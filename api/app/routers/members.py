"""FR-02 profile, directory and permission-aware introductions; notifications."""
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select

from sqlalchemy import and_, or_

from ..models import InterestRequest, Membership, MentorRequest, Notification, Opportunity, Profile, User
from ..security import Ctx, member, signed_in, two_factor_required
from ..services import audit, notify, send_email
from ..rewards import maybe_award_profile

router = APIRouter(tags=["members"])


# Per-field privacy. "members": any approved member; "connections": people you have an accepted
# introduction or mentoring call with; "private": only you and admins.
FIELDS = {"organisation": "members", "designation": "members", "geography": "members", "batch": "members",
          "industry": "members", "skills": "members", "bio": "members", "website": "connections",
          "email": "private"}
LEVELS = {"members", "connections", "private"}


def field_levels(p: Profile) -> dict:
    fv = p.field_visibility or {}
    out = {k: fv.get(k, d) if fv.get(k, d) in LEVELS else d for k, d in FIELDS.items()}
    if out["email"] == "members":  # email is never shown to all members
        out["email"] = "connections"
    return out


def connected(db, tenant_id: int, a: int, b: int) -> bool:
    if a == b:
        return True
    pair = or_(and_(MentorRequest.mentee_id == a, MentorRequest.mentor_id == b),
               and_(MentorRequest.mentee_id == b, MentorRequest.mentor_id == a))
    if db.scalar(select(MentorRequest.id).where(MentorRequest.institution_id == tenant_id, pair,
                                                MentorRequest.status.in_(("accepted", "completed"))).limit(1)):
        return True
    ir = (select(InterestRequest.id).join(Opportunity, Opportunity.id == InterestRequest.opportunity_id)
          .where(Opportunity.institution_id == tenant_id, InterestRequest.status == "accepted",
                 or_(and_(InterestRequest.requester_id == a, Opportunity.owner_id == b),
                     and_(InterestRequest.requester_id == b, Opportunity.owner_id == a))).limit(1))
    return bool(db.scalar(ir))


def profile_out(u: User, m: Membership | None, full: bool = False, viewer_connected: bool = False) -> dict:
    """full=True is the owner's own view. Otherwise each field is shown only if its privacy level allows."""
    p = u.profile
    vals = {"organisation": p.organisation, "designation": p.designation, "geography": p.geography,
            "batch": m.batch if m else None, "industry": p.industry, "skills": p.skills, "bio": p.bio,
            "website": p.website, "email": u.email}
    out = {"id": u.id, "name": u.name, "affiliation": m.affiliation if m else None, "headline": p.headline,
           "open_to_mentoring": p.open_to_mentoring, "mentor_topics": p.mentor_topics if p.open_to_mentoring else []}
    if full:
        out.update(vals, interests=p.interests, visibility=p.visibility, ai_consent=p.ai_consent,
                   roles=m.roles if m else [], field_visibility=field_levels(p),
                   mentor_monthly_slots=p.mentor_monthly_slots, digest_opt_in=p.digest_opt_in)
        return out
    lv = field_levels(p)
    for k, v in vals.items():
        if lv[k] == "members" or (lv[k] == "connections" and viewer_connected):
            out[k] = v
    out["connected"] = viewer_connected
    return out


@router.get("/me")
def me(ctx: Ctx = Depends(signed_in)):
    m = ctx.membership
    return {
        "user": profile_out(ctx.user, m, full=True),
        "email_verified": bool(ctx.user.email_verified_at),
        "membership": {"status": m.status if m else "none", "roles": m.roles if m else []},
        "is_admin": ctx.is_admin, "mfa": ctx.mfa, "admin_2fa_required": two_factor_required(),
    }


class ProfileIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    headline: str | None = Field(default=None, max_length=140)
    bio: str | None = Field(default=None, max_length=2000)
    organisation: str | None = Field(default=None, max_length=120)
    designation: str | None = Field(default=None, max_length=120)
    geography: str | None = Field(default=None, max_length=120)
    industry: str | None = Field(default=None, max_length=80)
    skills: list[str] | None = Field(default=None, max_length=30)
    interests: list[str] | None = Field(default=None, max_length=30)
    website: str | None = Field(default=None, max_length=200)
    visibility: str | None = None
    open_to_mentoring: bool | None = None
    ai_consent: bool | None = None
    field_visibility: dict[str, str] | None = None
    mentor_topics: list[str] | None = Field(default=None, max_length=8)
    mentor_monthly_slots: int | None = Field(default=None, ge=0, le=20)
    digest_opt_in: bool | None = None


@router.patch("/me/profile")
def update_profile(body: ProfileIn, ctx: Ctx = Depends(signed_in)):
    p, data = ctx.user.profile, body.model_dump(exclude_none=True)
    if "visibility" in data and data["visibility"] not in {"members", "connections", "hidden"}:
        raise HTTPException(422, "Unknown visibility")
    if data.get("website") and not data["website"].startswith("https://"):
        raise HTTPException(422, "Website must start with https://")
    if "field_visibility" in data:
        fv = data["field_visibility"]
        if any(k not in FIELDS or v not in LEVELS for k, v in fv.items()):
            raise HTTPException(422, "Unknown privacy field or level")
        if fv.get("email") == "members":
            raise HTTPException(422, "Email can be shared with connections only")
        data["field_visibility"] = {**(p.field_visibility or {}), **fv}
    if "mentor_topics" in data:
        data["mentor_topics"] = [t.strip()[:80] for t in data["mentor_topics"] if t.strip()]
    if "name" in data:
        ctx.user.name = data.pop("name").strip()
    for k, v in data.items():
        setattr(p, k, v)
    if {"visibility", "ai_consent", "field_visibility"} & data.keys():
        audit(ctx.db, ctx, ctx.user.id, "profile.privacy_changed", "user", ctx.user.id,
              visibility=p.visibility, ai_consent=p.ai_consent, fields=field_levels(p))
    if ctx.approved:
        maybe_award_profile(ctx.db, ctx.tenant.id, ctx.user)
    ctx.db.commit()
    return profile_out(ctx.user, ctx.membership, full=True)


@router.get("/members")
def directory(
    ctx: Ctx = Depends(member),
    q: str = "", affiliation: str = "", industry: str = "", geography: str = "", batch: str = "",
    skill: str = "", mentors: bool = False, limit: int = Query(50, le=200), offset: int = 0,
):
    """Only approved members of this institution, and only profiles visible to members."""
    stmt = (select(User, Membership).join(Membership, Membership.user_id == User.id).join(Profile)
            .where(Membership.institution_id == ctx.tenant.id, Membership.status == "approved",
                   Profile.visibility == "members"))
    if affiliation:
        stmt = stmt.where(Membership.affiliation == affiliation)
    if mentors:
        stmt = stmt.where(Profile.open_to_mentoring.is_(True))
    rows = ctx.db.execute(stmt.order_by(User.name)).all()
    out = []
    ql, sl, gl = q.lower(), skill.lower(), geography.lower()
    for u, m in rows:
        view = profile_out(u, m, viewer_connected=connected(ctx.db, ctx.tenant.id, ctx.user.id, u.id))
        # Search and filter only on what this viewer may see, so private fields cannot be probed.
        if batch and view.get("batch") != batch:
            continue
        if industry and view.get("industry") != industry:
            continue
        if gl and gl not in (view.get("geography") or "").lower():
            continue
        hay = " ".join([u.name, view["headline"], view.get("organisation") or "", *(view.get("skills") or [])]).lower()
        if ql and ql not in hay:
            continue
        if sl and sl not in [s.lower() for s in view.get("skills") or []]:
            continue
        out.append(view)
    return {"total": len(out), "items": out[offset:offset + limit]}


@router.get("/members/{user_id}")
def member_profile(user_id: int, ctx: Ctx = Depends(member)):
    u = ctx.db.get(User, user_id)
    m = u and ctx.db.scalar(select(Membership).where(Membership.user_id == user_id,
                                                     Membership.institution_id == ctx.tenant.id))
    if not u or not m or m.status != "approved" or (u.profile.visibility != "members" and u.id != ctx.user.id):
        raise HTTPException(404, "Member not found")
    return profile_out(u, m, viewer_connected=connected(ctx.db, ctx.tenant.id, ctx.user.id, u.id))


class IntroIn(BaseModel):
    message: str = Field(min_length=10, max_length=600)


@router.post("/members/{user_id}/introductions", status_code=202)
def request_intro(user_id: int, body: IntroIn, ctx: Ctx = Depends(member)):
    """Contact through the platform: the recipient decides whether to reply; no email is revealed."""
    target = ctx.db.get(User, user_id)
    tm = target and ctx.db.scalar(select(Membership).where(Membership.user_id == user_id,
                                                           Membership.institution_id == ctx.tenant.id))
    if not target or not tm or tm.status != "approved" or target.profile.visibility == "hidden" or target.id == ctx.user.id:
        raise HTTPException(404, "Member not found")
    notify(ctx.db, target.id, f"{ctx.user.name} would like an introduction: {body.message}", f"/members/{ctx.user.id}")
    send_email(ctx.db, target.email, f"{ctx.user.name} asked for an introduction on QlickStarter",
               "Sign in to QlickStarter to view the message and reply if you wish.")
    audit(ctx.db, ctx, ctx.user.id, "intro.requested", "user", target.id)
    ctx.db.commit()
    return {"message": "Introduction requested. They decide whether to reply."}


@router.get("/me/notifications")
def notifications(ctx: Ctx = Depends(signed_in)):
    rows = ctx.db.scalars(select(Notification).where(Notification.user_id == ctx.user.id)
                          .order_by(Notification.at.desc()).limit(50))
    return [{"id": n.id, "text": n.text, "link": n.link, "read": n.read, "at": n.at} for n in rows]


@router.post("/me/notifications/read")
def mark_read(ctx: Ctx = Depends(signed_in)):
    for n in ctx.db.scalars(select(Notification).where(Notification.user_id == ctx.user.id, Notification.read.is_(False))):
        n.read = True
    ctx.db.commit()
    return {"ok": True}
