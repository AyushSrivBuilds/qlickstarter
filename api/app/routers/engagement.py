"""FR-06 campaigns, FR-07 events, FR-08 nominations, FR-13 search."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select

from ..campus import PAID_CHECKOUT, PILLARS, ensure_programs
from ..models import (Campaign, CampaignSignup, Event, EventRegistration, Membership, Nomination, Opportunity, Profile,
                      Program, User, utcnow)
from ..security import Ctx, get_ctx, verified_email
from .auth import rate_limit
from ..rewards import award
from ..services import audit, notify, score, send_email, tokens

router = APIRouter(tags=["engagement"])


def event_out(e: Event, ctx: Ctx, count: int) -> dict:
    mine = None
    if ctx.user:
        r = ctx.db.scalar(select(EventRegistration).where(EventRegistration.event_id == e.id,
                                                          EventRegistration.user_id == ctx.user.id))
        mine = r.status if r else None
    d = {"id": e.id, "title": e.title, "description": e.description, "kind": e.kind, "starts_at": e.starts_at,
         "format": e.format, "location": e.location, "capacity": e.capacity, "registered": count,
         "status": e.status, "my_registration": mine, "program_id": e.program_id, "campaign_id": e.campaign_id}
    if mine == "confirmed":
        d["meeting_url"] = e.meeting_url  # the joining link is only shown to registrants
    return d


def _count(ctx: Ctx, eid: int) -> int:
    return ctx.db.scalar(select(func.count()).select_from(EventRegistration)
                         .where(EventRegistration.event_id == eid, EventRegistration.status == "confirmed")) or 0


@router.get("/events")
def events(ctx: Ctx = Depends(get_ctx)):
    rows = ctx.db.scalars(select(Event).where(Event.institution_id == ctx.tenant.id, Event.status != "draft")
                          .order_by(Event.starts_at))
    return [event_out(e, ctx, _count(ctx, e.id)) for e in rows]


@router.post("/events/{eid}/register")
def register(eid: int, ctx: Ctx = Depends(verified_email)):
    """One registration per member and event. AI Campus batches put members on a waiting list when full."""
    # Lock the event row so two last-seat registrations can't both succeed (Postgres; SQLite serialises writes).
    e = ctx.db.scalar(select(Event).where(Event.id == eid).with_for_update())
    if not e or e.institution_id != ctx.tenant.id or e.status == "draft":
        raise HTTPException(404, "Event not found")
    if e.status != "open":
        raise HTTPException(409, f"Registration is {e.status}")
    prog = ctx.db.get(Program, e.program_id) if e.program_id else None
    if prog and prog.fee_type == "paid" and not PAID_CHECKOUT:
        raise HTTPException(409, "Paid registration for this programme opens soon. Register your interest to be told first.")
    r = ctx.db.scalar(select(EventRegistration).where(EventRegistration.event_id == eid,
                                                      EventRegistration.user_id == ctx.user.id))
    if r and r.status in ("confirmed", "waitlisted"):
        return event_out(e, ctx, _count(ctx, eid))  # members register once; repeat calls are harmless
    full = e.capacity is not None and _count(ctx, eid) >= e.capacity
    if full and not prog:
        raise HTTPException(409, "This event is full")
    status = "waitlisted" if full else "confirmed"
    if r:
        r.status, r.at = status, utcnow()
    else:
        ctx.db.add(EventRegistration(event_id=eid, user_id=ctx.user.id, status=status))
    if status == "confirmed":
        send_email(ctx.db, ctx.user.email, f"You're registered: {e.title}",
                   f"{e.title}\n{_ist(e.starts_at)}\n{e.format} {e.location}\n{e.meeting_url}")
    else:
        send_email(ctx.db, ctx.user.email, f"You're on the waiting list: {e.title}",
                   f"{e.title} is full. We'll email you if a seat opens up.")
    audit(ctx.db, ctx, ctx.user.id, f"event.{status}", "event", eid)
    ctx.db.commit()
    return event_out(e, ctx, _count(ctx, eid))


def _ist(d) -> str:
    from datetime import timedelta, timezone
    d = d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone(timedelta(hours=5, minutes=30))).strftime("%d %b %Y, %I:%M %p IST")


@router.delete("/events/{eid}/register")
def unregister(eid: int, ctx: Ctx = Depends(verified_email)):
    r = ctx.db.scalar(select(EventRegistration).where(EventRegistration.event_id == eid,
                                                      EventRegistration.user_id == ctx.user.id))
    if not r or r.status == "cancelled":
        raise HTTPException(404, "Not registered")
    was_confirmed = r.status == "confirmed"
    r.status = "cancelled"
    audit(ctx.db, ctx, ctx.user.id, "event.unregistered", "event", eid)
    e = ctx.db.get(Event, eid)
    if was_confirmed and e and e.status == "open":
        ctx.db.flush()
        nxt = ctx.db.scalar(select(EventRegistration).where(EventRegistration.event_id == eid,
                                                            EventRegistration.status == "waitlisted")
                            .order_by(EventRegistration.at, EventRegistration.id))
        if nxt and (e.capacity is None or _count(ctx, eid) < e.capacity):
            nxt.status = "confirmed"
            notify(ctx.db, nxt.user_id, f"A seat opened up: you're now registered for {e.title}", "/me/learning/")
            send_email(ctx.db, nxt.user.email, f"A seat opened up: {e.title}",
                       f"You're now registered.\n{_ist(e.starts_at)}\n{e.format} {e.location}\n{e.meeting_url}")
            audit(ctx.db, ctx, None, "event.promoted", "event", eid, user_id=nxt.user_id)
    ctx.db.commit()
    return {"ok": True}


@router.get("/campaigns/{slug}")
def campaign(slug: str, ctx: Ctx = Depends(get_ctx)):
    c = ctx.db.scalar(select(Campaign).where(Campaign.institution_id == ctx.tenant.id, Campaign.slug == slug,
                                             Campaign.status != "draft"))
    if not c:
        raise HTTPException(404, "Campaign not found")
    n = ctx.db.scalar(select(func.count()).select_from(CampaignSignup).where(CampaignSignup.campaign_id == c.id))
    evs = ctx.db.scalars(select(Event).where(Event.campaign_id == c.id, Event.status != "draft").order_by(Event.starts_at))
    return {"slug": c.slug, "title": c.title, "story": c.story, "cta": c.cta, "status": c.status,
            "updates": c.updates, "signups": n, "starts_at": c.starts_at, "ends_at": c.ends_at,
            "events": [event_out(e, ctx, _count(ctx, e.id)) for e in evs]}


@router.get("/campaigns")
def public_campaigns(ctx: Ctx = Depends(get_ctx)):
    rows = ctx.db.scalars(select(Campaign).where(Campaign.institution_id == ctx.tenant.id, Campaign.status == "live")
                          .order_by(Campaign.id.desc()))
    return [{"slug": c.slug, "title": c.title, "story": c.story} for c in rows]


class SignupIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    source: str = Field(default="direct", max_length=60)
    consent: bool


@router.post("/campaigns/{slug}/signups", status_code=202)
def campaign_signup(slug: str, body: SignupIn, ctx: Ctx = Depends(get_ctx)):
    """Open to anyone (curtain raiser), records attribution, one sign-up per email."""
    if not body.consent:
        raise HTTPException(422, "Consent is required to receive updates")
    c = ctx.db.scalar(select(Campaign).where(Campaign.institution_id == ctx.tenant.id, Campaign.slug == slug))
    if not c or c.status != "live":
        raise HTTPException(404, "This campaign is not open")
    email = body.email.lower()
    if not ctx.db.scalar(select(CampaignSignup).where(CampaignSignup.campaign_id == c.id, CampaignSignup.email == email)):
        ctx.db.add(CampaignSignup(campaign_id=c.id, name=body.name.strip(), email=email, source=body.source,
                                  user_id=ctx.user.id if ctx.user else None))
        send_email(ctx.db, email, f"Thanks for joining: {c.title}", "We'll keep you posted. Unsubscribe any time.")
        if ctx.approved and ctx.user.email == email:
            award(ctx.db, ctx.tenant.id, ctx.user.id, "campaign_signup", f"campaign:{c.id}", note=f"Backed {c.title}")
        ctx.db.commit()
    return {"message": "Thank you. Check your email for a confirmation."}


class NominationIn(BaseModel):
    kind: str
    nominee_name: str = Field(min_length=2, max_length=120)
    nominee_org: str = Field(min_length=2, max_length=160)
    nominee_contact: EmailStr | None = None
    reason: str = Field(min_length=20, max_length=1500)


@router.post("/nominations", status_code=201)
def nominate(body: NominationIn, ctx: Ctx = Depends(verified_email)):
    if body.kind not in {"cxo_podcast", "startup"}:
        raise HTTPException(422, "Kind must be cxo_podcast or startup")
    n = Nomination(institution_id=ctx.tenant.id, nominated_by=ctx.user.id, kind=body.kind,
                   nominee_name=body.nominee_name, nominee_org=body.nominee_org,
                   nominee_contact=str(body.nominee_contact or ""), reason=body.reason)
    ctx.db.add(n)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "nomination.created", "nomination", n.id)
    ctx.db.commit()
    return {"id": n.id, "message": "Thank you. We contact the nominee for consent before anything is published."}


@router.get("/search")
def search(q: str, ctx: Ctx = Depends(get_ctx), type: str = "all", geography: str = ""):
    """FR-13 keyword search over authorised data only. Semantic search (pgvector) plugs in behind this endpoint."""
    tok = tokens(q)
    results = []
    if type in ("all", "opportunities"):
        stmt = select(Opportunity).where(Opportunity.institution_id == ctx.tenant.id, Opportunity.status == "published")
        if not ctx.approved:
            stmt = stmt.where(Opportunity.visibility == "public")
        for o in ctx.db.scalars(stmt):
            s, hits = score(tok, " ".join([*o.tags, o.type, o.industry, *[n.label for n in o.needs]]),
                            f"{o.title} {o.description} {o.problem}")
            if s:
                results.append({"kind": "opportunity", "type": o.type, "id": o.id, "title": o.title,
                                "subtitle": f"{o.type} · {o.stage} · {o.industry}", "score": s, "matched": hits})
    if type in ("all", "people") and ctx.approved:
        rows = ctx.db.execute(select(User, Membership).join(Membership, Membership.user_id == User.id).join(Profile)
                              .where(Membership.institution_id == ctx.tenant.id, Membership.status == "approved",
                                     Profile.visibility == "members"))
        for u, m in rows:
            p = u.profile
            if geography and geography.lower() not in p.geography.lower():
                continue
            s, hits = score(tok, " ".join([*p.skills, p.industry, p.geography, m.affiliation,
                                           "mentor" if p.open_to_mentoring else ""]),
                            f"{u.name} {p.headline} {p.organisation}")
            if s:
                results.append({"kind": "person", "id": u.id, "title": u.name,
                                "subtitle": f"{p.headline} · {p.organisation} · {p.geography}", "score": s,
                                "matched": hits})
    if type in ("all", "programs", "workshops"):
        ensure_programs(ctx.db, ctx.tenant.id)
        for p in ctx.db.scalars(select(Program).where(Program.institution_id == ctx.tenant.id, Program.status != "draft")):
            s, hits = score(tok, f"{p.pillar} {PILLARS.get(p.pillar, '')} ai {p.kind} {p.level}",
                            f"{p.title} {p.summary} {p.audience}")
            if s:
                results.append({"kind": "program", "id": p.id, "slug": p.slug, "title": p.title,
                                "subtitle": f"AI Campus · {PILLARS.get(p.pillar, '')} · {p.duration}", "score": s,
                                "matched": hits})
    if type in ("all", "events"):
        for e in ctx.db.scalars(select(Event).where(Event.institution_id == ctx.tenant.id, Event.status != "draft")):
            s, hits = score(tok, e.kind, f"{e.title} {e.description}")
            if s:
                results.append({"kind": "event", "id": e.id, "title": e.title,
                                "subtitle": f"{e.starts_at:%d %b %Y} · {e.format}", "score": s, "matched": hits})
    results.sort(key=lambda r: -r["score"])
    groups: dict[str, list] = {}
    for r in results[:80]:
        groups.setdefault(r["kind"], []).append(r)
    return {"query": q, "total": len(results), "items": results[:50], "groups": groups,
            "note": None if results else "No authorised results. Try fewer words or another filter."}


class EnquiryIn(BaseModel):
    org: str = Field(min_length=2, max_length=160)
    kind: str = Field(pattern="^(university|alumni-chapter|company|incubator|other)$")
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    message: str = Field(default="", max_length=1500)


@router.post("/partner-enquiries", status_code=202, dependencies=[Depends(rate_limit)])
def partner_enquiry(body: EnquiryIn, ctx: Ctx = Depends(get_ctx)):
    """Public: an institution or company asks to launch its own community. Reviewed by admins."""
    from ..models import PartnerEnquiry
    email = body.email.lower()
    ctx.db.add(PartnerEnquiry(org=body.org.strip(), kind=body.kind, name=body.name.strip(), email=email,
                              message=body.message.strip()))
    send_email(ctx.db, email, "We received your QlickStarter enquiry",
               f"Thanks, {body.name.strip()}. Our team will reply within five working days.")
    ctx.db.commit()
    return {"message": "Thank you. We'll be in touch within five working days."}
