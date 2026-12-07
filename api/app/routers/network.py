"""Partner hubs, mentor calls and the weekly digest."""
import hmac
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from ..config import settings
from ..db import get_db
from ..models import (DigestRun, Event, Institution, Membership, MentorRequest, Opportunity, Profile, User, utcnow)
from ..security import Ctx, admin, get_ctx, member, signed_in, verified_email
from ..rewards import award
from ..services import audit, match_reasons, notify, send_email

router = APIRouter(tags=["network"])


# ---------------- Partner hubs ----------------

def hub_out(db, t: Institution, detail: bool = False) -> dict:
    members = db.scalar(select(func.count()).select_from(Membership)
                        .where(Membership.institution_id == t.id, Membership.status == "approved"))
    d = {"slug": t.slug, "name": t.name, "short_name": t.short_name or t.name, "tagline": t.tagline,
         "kind": t.kind, "region": t.region, "status": t.hub_status, "featured": t.featured, "members": members}
    if detail:
        now = utcnow()
        d.update(about=t.about, website=t.website,
                 mentors=db.scalar(select(func.count()).select_from(Membership).join(Profile, Profile.user_id == Membership.user_id)
                                   .where(Membership.institution_id == t.id, Membership.status == "approved",
                                          Profile.open_to_mentoring.is_(True), Profile.visibility == "members")),
                 ventures=db.scalar(select(func.count()).select_from(Opportunity)
                                    .where(Opportunity.institution_id == t.id, Opportunity.status == "published")),
                 upcoming_events=db.scalar(select(func.count()).select_from(Event)
                                           .where(Event.institution_id == t.id, Event.status == "open",
                                                  Event.starts_at >= now)))
    return d


@router.get("/hubs")
def hubs(db=Depends(get_db)):
    rows = db.scalars(select(Institution).where(Institution.hub_status != "hidden")
                      .order_by(Institution.featured.desc(), Institution.name)).all()
    return [hub_out(db, t) for t in rows]


@router.get("/hubs/{slug}")
def hub(slug: str, db=Depends(get_db)):
    t = db.scalar(select(Institution).where(Institution.slug == slug, Institution.hub_status != "hidden"))
    if not t:
        raise HTTPException(404, "Hub not found")
    return hub_out(db, t, detail=True)


class HubJoinIn(BaseModel):
    affiliation: str = Field(pattern="^(Alumni|Student|Faculty|Founder|Investor|Industry)$")
    batch: str | None = Field(default=None, max_length=60)


@router.post("/hubs/{slug}/join", status_code=202)
def join_hub(slug: str, body: HubJoinIn, ctx: Ctx = Depends(verified_email)):
    """An existing QlickStarter account asks to join another partner hub; that hub's admins verify it."""
    t = ctx.db.scalar(select(Institution).where(Institution.slug == slug, Institution.hub_status == "live"))
    if not t:
        raise HTTPException(404, "This hub is not open for members yet")
    m = ctx.db.scalar(select(Membership).where(Membership.user_id == ctx.user.id, Membership.institution_id == t.id))
    if m:
        return {"status": m.status, "message": "You have already asked to join this hub."}
    ctx.db.add(Membership(user_id=ctx.user.id, institution_id=t.id, affiliation=body.affiliation, batch=body.batch,
                          roles=[], source="hub-directory"))
    ctx.db.commit()
    return {"status": "pending", "message": f"Request sent. {t.short_name or t.name} admins will verify your membership."}


@router.get("/me/hubs")
def my_hubs(ctx: Ctx = Depends(signed_in)):
    rows = ctx.db.execute(select(Membership, Institution).join(Institution)
                          .where(Membership.user_id == ctx.user.id)).all()
    return [{"slug": t.slug, "name": t.short_name or t.name, "status": m.status} for m, t in rows]


class HubIn(BaseModel):
    slug: str = Field(pattern="^[a-z0-9][a-z0-9-]{1,38}$")
    name: str = Field(min_length=2, max_length=200)
    short_name: str = Field(default="", max_length=60)
    tagline: str = Field(default="", max_length=200)
    about: str = Field(default="", max_length=3000)
    kind: str = Field(default="university", pattern="^(university|alumni-chapter|company|incubator|other)$")
    region: str = Field(default="", max_length=120)
    website: str = Field(default="", max_length=200)
    status: str = Field(default="coming-soon", pattern="^(live|coming-soon|hidden)$")


@router.post("/admin/hubs", status_code=201)
def create_hub(body: HubIn, ctx: Ctx = Depends(admin)):
    """Platform admins add partner hubs. A hub's own admins are then given the institution_admin role."""
    if not ctx.user.is_platform_admin:
        raise HTTPException(403, "Only platform administrators can add hubs")
    if body.website and not body.website.startswith("https://"):
        raise HTTPException(422, "Website must start with https://")
    if ctx.db.scalar(select(Institution).where(Institution.slug == body.slug)):
        raise HTTPException(409, "A hub with this address already exists")
    t = Institution(slug=body.slug, name=body.name, short_name=body.short_name, tagline=body.tagline,
                    about=body.about, kind=body.kind, region=body.region, website=body.website,
                    hub_status=body.status)
    ctx.db.add(t)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "hub.created", "institution", t.id, slug=t.slug)
    ctx.db.commit()
    return hub_out(ctx.db, t, detail=True)


class HubStatusIn(BaseModel):
    status: str = Field(pattern="^(live|coming-soon|hidden)$")


@router.post("/admin/hubs/{slug}/status")
def hub_status(slug: str, body: HubStatusIn, ctx: Ctx = Depends(admin)):
    if not ctx.user.is_platform_admin:
        raise HTTPException(403, "Only platform administrators can change hubs")
    t = ctx.db.scalar(select(Institution).where(Institution.slug == slug))
    if not t:
        raise HTTPException(404, "Hub not found")
    t.hub_status = body.status
    audit(ctx.db, ctx, ctx.user.id, "hub.status", "institution", t.id, status=body.status)
    ctx.db.commit()
    return hub_out(ctx.db, t)


# ---------------- Mentor calls ----------------

def _month_start() -> datetime:
    n = utcnow()
    return n.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def _slots_left(db, tenant_id: int, mentor: User) -> int:
    used = db.scalar(select(func.count()).select_from(MentorRequest).where(
        MentorRequest.institution_id == tenant_id, MentorRequest.mentor_id == mentor.id,
        MentorRequest.status.in_(("accepted", "completed")), MentorRequest.decided_at >= _month_start()))
    return max(0, (mentor.profile.mentor_monthly_slots or 0) - (used or 0))


@router.get("/mentors")
def mentors(ctx: Ctx = Depends(member), topic: str = "", q: str = "", limit: int = Query(50, le=200)):
    rows = ctx.db.execute(select(User, Membership).join(Membership, Membership.user_id == User.id).join(Profile)
                          .where(Membership.institution_id == ctx.tenant.id, Membership.status == "approved",
                                 Profile.open_to_mentoring.is_(True), Profile.visibility == "members",
                                 User.id != ctx.user.id).order_by(User.name)).all()
    tl, ql, out = topic.strip().lower(), q.strip().lower(), []
    for u, m in rows:
        topics = u.profile.mentor_topics or []
        if tl and tl not in [t.lower() for t in topics]:
            continue
        if ql and ql not in " ".join([u.name, u.profile.headline, *topics]).lower():
            continue
        out.append({"id": u.id, "name": u.name, "headline": u.profile.headline, "affiliation": m.affiliation,
                    "topics": topics, "slots_left": _slots_left(ctx.db, ctx.tenant.id, u)})
    all_topics = sorted({t for u, _ in rows for t in (u.profile.mentor_topics or [])}, key=str.lower)
    return {"topics": all_topics, "items": out[:limit]}


class MentorAskIn(BaseModel):
    topic: str = Field(min_length=2, max_length=80)
    message: str = Field(min_length=20, max_length=1000)
    duration_min: int = Field(default=30)


@router.post("/mentors/{mentor_id}/requests", status_code=201)
def ask_mentor(mentor_id: int, body: MentorAskIn, ctx: Ctx = Depends(member)):
    if body.duration_min not in (15, 30, 45):
        raise HTTPException(422, "Calls are 15, 30 or 45 minutes")
    u = ctx.db.get(User, mentor_id)
    m = u and ctx.db.scalar(select(Membership).where(Membership.user_id == mentor_id,
                                                     Membership.institution_id == ctx.tenant.id))
    if (not u or u.id == ctx.user.id or not m or m.status != "approved" or not u.profile.open_to_mentoring
            or u.profile.visibility != "members"):
        raise HTTPException(404, "Mentor not found")
    if body.topic.lower() not in [t.lower() for t in u.profile.mentor_topics or []]:
        raise HTTPException(422, "Choose one of this mentor's topics")
    open_ = ctx.db.scalar(select(MentorRequest).where(
        MentorRequest.institution_id == ctx.tenant.id, MentorRequest.mentee_id == ctx.user.id,
        MentorRequest.mentor_id == u.id, MentorRequest.status.in_(("pending", "accepted"))))
    if open_:
        raise HTTPException(409, "You already have an open request with this mentor")
    pending = ctx.db.scalar(select(func.count()).select_from(MentorRequest).where(
        MentorRequest.mentee_id == ctx.user.id, MentorRequest.status == "pending"))
    if pending >= 3:
        raise HTTPException(429, "You can have up to three pending mentor requests at a time")
    if _slots_left(ctx.db, ctx.tenant.id, u) <= 0:
        raise HTTPException(409, "This mentor has no free slots this month")
    r = MentorRequest(institution_id=ctx.tenant.id, mentee_id=ctx.user.id, mentor_id=u.id, topic=body.topic,
                      message=body.message.strip(), duration_min=body.duration_min)
    ctx.db.add(r)
    ctx.db.flush()
    notify(ctx.db, u.id, f"{ctx.user.name} asked for a {body.duration_min}-minute call on {body.topic}", "/mentors/")
    send_email(ctx.db, u.email, f"Mentoring request: {body.topic}",
               f"{ctx.user.name} asked for a {body.duration_min}-minute call on {body.topic}.\n\n\"{r.message}\"\n\n"
               f"Accept or decline: {settings.public_base_url}/mentors/")
    audit(ctx.db, ctx, ctx.user.id, "mentor.requested", "mentor_request", r.id)
    ctx.db.commit()
    return {"id": r.id, "status": r.status, "message": "Request sent. You'll hear back by email."}


def _req_out(r: MentorRequest, me_id: int) -> dict:
    shared = r.status in ("accepted", "completed")
    other = r.mentor if r.mentee_id == me_id else r.mentee
    return {"id": r.id, "role": "mentee" if r.mentee_id == me_id else "mentor", "with": {"id": other.id, "name": other.name},
            "topic": r.topic, "message": r.message, "duration_min": r.duration_min, "status": r.status,
            "response_note": r.response_note, "meeting_link": r.meeting_link if shared else "",
            "contact_email": other.email if shared else None, "rating": r.rating, "created_at": r.created_at}


@router.get("/me/mentoring")
def my_mentoring(ctx: Ctx = Depends(member)):
    rows = ctx.db.scalars(select(MentorRequest).where(
        MentorRequest.institution_id == ctx.tenant.id,
        (MentorRequest.mentee_id == ctx.user.id) | (MentorRequest.mentor_id == ctx.user.id))
        .order_by(MentorRequest.created_at.desc()).limit(100)).all()
    return [_req_out(r, ctx.user.id) for r in rows]


class MentorRespondIn(BaseModel):
    action: str = Field(pattern="^(accept|decline)$")
    note: str = Field(default="", max_length=600)
    meeting_link: str = Field(default="", max_length=300)


def _own(ctx: Ctx, rid: int) -> MentorRequest:
    r = ctx.db.get(MentorRequest, rid)
    if not r or r.institution_id != ctx.tenant.id or ctx.user.id not in (r.mentee_id, r.mentor_id):
        raise HTTPException(404, "Request not found")
    return r


@router.post("/mentor-requests/{rid}/respond")
def respond(rid: int, body: MentorRespondIn, ctx: Ctx = Depends(member)):
    r = _own(ctx, rid)
    if r.mentor_id != ctx.user.id:
        raise HTTPException(403, "Only the mentor can respond")
    if r.status != "pending":
        raise HTTPException(409, "This request has already been answered")
    if body.meeting_link and not body.meeting_link.startswith("https://"):
        raise HTTPException(422, "Meeting link must start with https://")
    if body.action == "accept" and _slots_left(ctx.db, ctx.tenant.id, ctx.user) <= 0:
        raise HTTPException(409, "You have no free slots left this month. Raise your slots in your profile first.")
    r.status = "accepted" if body.action == "accept" else "declined"
    r.response_note, r.meeting_link, r.decided_at = body.note.strip(), body.meeting_link, utcnow()
    if r.status == "accepted":
        text = (f"{ctx.user.name} accepted your call on {r.topic}. "
                f"Contact: {ctx.user.email}. {('Meeting link: ' + r.meeting_link) if r.meeting_link else ''}")
    else:
        text = f"{ctx.user.name} can't take your call on {r.topic} right now."
    if r.response_note:
        text += f"\n\nNote: {r.response_note}"
    notify(ctx.db, r.mentee_id, text.split("\n")[0], "/mentors/")
    send_email(ctx.db, r.mentee.email, f"Your mentoring request: {r.status}", text)
    audit(ctx.db, ctx, ctx.user.id, f"mentor.{r.status}", "mentor_request", r.id)
    ctx.db.commit()
    return _req_out(r, ctx.user.id)


@router.post("/mentor-requests/{rid}/cancel")
def cancel(rid: int, ctx: Ctx = Depends(member)):
    r = _own(ctx, rid)
    if r.status not in ("pending", "accepted"):
        raise HTTPException(409, "This request is closed")
    r.status = "cancelled"
    other = r.mentor if r.mentee_id == ctx.user.id else r.mentee
    notify(ctx.db, other.id, f"{ctx.user.name} cancelled the call on {r.topic}", "/mentors/")
    ctx.db.commit()
    return _req_out(r, ctx.user.id)


class CompleteIn(BaseModel):
    rating: int | None = Field(default=None, ge=1, le=5)


@router.post("/mentor-requests/{rid}/complete")
def complete(rid: int, body: CompleteIn, ctx: Ctx = Depends(member)):
    r = _own(ctx, rid)
    if r.status not in ("accepted", "completed"):
        raise HTTPException(409, "Only accepted calls can be marked as done")
    r.status = "completed"
    if body.rating and r.mentee_id == ctx.user.id:
        r.rating = body.rating
    if r.mentee_id == ctx.user.id:  # points only when the mentee confirms the call happened
        award(ctx.db, r.institution_id, r.mentor_id, "mentor_call", f"mentor-call:{r.id}",
              note=f"Mentored {r.mentee.name} on {r.topic}")
        award(ctx.db, r.institution_id, r.mentee_id, "mentee_call", f"mentee-call:{r.id}",
              note=f"Mentor call on {r.topic}")
    ctx.db.commit()
    return _req_out(r, ctx.user.id)


# ---------------- Weekly digest ----------------

def unsubscribe_token(user_id: int) -> str:
    return jwt.encode({"sub": str(user_id), "purpose": "digest-unsub"}, settings.jwt_secret, algorithm="HS256")


def build_digest(db, user: User, since: datetime) -> tuple[str, int]:
    """Plain-text digest of what's new across the user's approved hubs, ranked by their interests."""
    p = user.profile
    terms = [*(p.interests or []), *(p.skills or []), p.industry or ""]
    hubs = db.scalars(select(Membership.institution_id).where(Membership.user_id == user.id,
                                                              Membership.status == "approved")).all()
    if not hubs:
        return "", 0
    now = utcnow()
    opps = db.scalars(select(Opportunity).where(Opportunity.institution_id.in_(hubs), Opportunity.status == "published",
                                                Opportunity.published_at >= since, Opportunity.owner_id != user.id)
                      .order_by(Opportunity.published_at.desc()).limit(40)).all()
    ranked = sorted(((match_reasons(terms, o), o) for o in opps), key=lambda x: -len(x[0]))
    ideas = ranked[:5]
    openings = [(r, o) for r, o in ranked if o.needs][:5]
    events = db.scalars(select(Event).where(Event.institution_id.in_(hubs), Event.status == "open",
                                            Event.starts_at >= now, Event.starts_at <= now + timedelta(days=30))
                        .order_by(Event.starts_at).limit(5)).all()
    n = len(ideas) + len(openings) + len(events)
    if not n:
        return "", 0
    base = settings.public_base_url
    lines = [f"Hi {user.name.split()[0]},", "", "Here is what's new on QlickStarter this week.", ""]
    if ideas:
        lines.append("NEW IDEAS AND VENTURES")
        for r, o in ideas:
            why = f" (matches {', '.join(r[:3])})" if r else ""
            lines.append(f"- {o.title}{why}\n  {base}/innovate/view/?id={o.id}")
        lines.append("")
    if openings:
        lines.append("OPEN ROLES ON VENTURES")
        for _, o in openings:
            lines.append(f"- {o.title}: looking for {', '.join(x.label for x in o.needs[:3])}\n  {base}/innovate/view/?id={o.id}")
        lines.append("")
    if events:
        lines.append("COMING UP")
        for e in events:
            lines.append(f"- {e.starts_at:%d %b}: {e.title} ({e.format})\n  {base}/events/")
        lines.append("")
    lines += ["Find a mentor: " + base + "/mentors/", "",
              "You get this because weekly digests are on in your profile.",
              f"Unsubscribe in one click: {base}/unsubscribe/?token={unsubscribe_token(user.id)}"]
    return "\n".join(lines), n


def _week(now: datetime) -> str:
    y, w, _ = now.isocalendar()
    return f"{y}-W{w:02d}"


def run_digest(db, limit: int) -> dict:
    now = utcnow()
    week = _week(now)
    done = select(DigestRun.user_id).where(DigestRun.week == week)
    users = db.scalars(select(User).join(Profile).where(
        Profile.digest_opt_in.is_(True), User.email_verified_at.is_not(None), User.id.not_in(done))
        .order_by(User.id).limit(limit * 3)).all()
    sent = skipped = 0
    for u in users:
        if sent >= limit:
            break
        body, n = build_digest(db, u, now - timedelta(days=7))
        db.add(DigestRun(user_id=u.id, week=week, items=n))
        if n:
            send_email(db, u.email, f"Your QlickStarter week: {n} new for you", body)
            sent += 1
        else:
            skipped += 1
    db.commit()
    remaining = db.scalar(select(func.count()).select_from(User).join(Profile).where(
        Profile.digest_opt_in.is_(True), User.email_verified_at.is_not(None), User.id.not_in(done)))
    return {"week": week, "sent": sent, "skipped_empty": skipped, "remaining": remaining}


@router.post("/jobs/weekly-digest")
def digest_job(x_job_token: str | None = Header(default=None), db=Depends(get_db)):
    """Called by the scheduled GitHub Action. Safe to run daily: each user gets at most one digest a week."""
    if not settings.job_token or not hmac.compare_digest(settings.job_token, x_job_token or ""):
        raise HTTPException(403, "Invalid job token")
    return run_digest(db, settings.digest_daily_cap)


@router.get("/me/digest-preview")
def digest_preview(ctx: Ctx = Depends(member)):
    body, n = build_digest(ctx.db, ctx.user, utcnow() - timedelta(days=7))
    return {"items": n, "body": body or "Nothing new for you this week yet."}


class UnsubIn(BaseModel):
    token: str


@router.post("/digest/unsubscribe")
def unsubscribe(body: UnsubIn, db=Depends(get_db)):
    try:
        data = jwt.decode(body.token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(400, "This link is not valid")
    if data.get("purpose") != "digest-unsub":
        raise HTTPException(400, "This link is not valid")
    p = db.get(Profile, int(data["sub"]))
    if p:
        p.digest_opt_in = False
        db.commit()
    return {"message": "You won't get the weekly digest any more. You can turn it back on in your profile."}
