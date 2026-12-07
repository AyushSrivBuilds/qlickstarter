"""FR-16 administration. Every route requires an institution admin who signed in with an authenticator code."""
import csv
import io
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from ..models import (AuditEvent, OutboundEmail, Campaign, CampaignSignup, Event, EventRegistration, Membership, ModerationDecision,
                      Nomination, Opportunity, Program, Trainer, User, utcnow)
from ..security import Ctx, admin
from ..rewards import award, maybe_award_profile
from .. import mailer
from ..config import settings
from ..services import audit, notify, send_email
from .auth import send_verification
from .opportunities import out as opp_out

router = APIRouter(prefix="/admin", tags=["admin"])


def _csv(rows: list[list], filename: str) -> Response:
    buf = io.StringIO()
    w = csv.writer(buf)
    for r in rows:
        # Neutralise spreadsheet formula injection in exported cells.
        w.writerow(["'" + str(v) if str(v)[:1] in ("=", "+", "-", "@", "\t", "\r") else ("" if v is None else v) for v in r])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@router.get("/overview")
def overview(ctx: Ctx = Depends(admin)):
    t, db = ctx.tenant.id, ctx.db
    c = lambda stmt: db.scalar(stmt) or 0  # noqa: E731
    return {
        "pending_memberships": c(select(func.count()).select_from(Membership)
                                 .where(Membership.institution_id == t, Membership.status == "pending")),
        "approved_members": c(select(func.count()).select_from(Membership)
                              .where(Membership.institution_id == t, Membership.status == "approved")),
        "in_review": c(select(func.count()).select_from(Opportunity)
                       .where(Opportunity.institution_id == t, Opportunity.status == "submitted")),
        "published": c(select(func.count()).select_from(Opportunity)
                       .where(Opportunity.institution_id == t, Opportunity.status == "published")),
        "open_nominations": c(select(func.count()).select_from(Nomination)
                              .where(Nomination.institution_id == t, Nomination.status == "pending")),
    }


# ---- memberships ----

@router.get("/memberships")
def memberships(ctx: Ctx = Depends(admin), status: str = "pending"):
    rows = ctx.db.execute(select(Membership, User).join(User, User.id == Membership.user_id)
                          .where(Membership.institution_id == ctx.tenant.id, Membership.status == status)
                          .order_by(Membership.created_at)).all()
    return [{"id": m.id, "user_id": u.id, "name": u.name, "email": u.email, "email_verified": bool(u.email_verified_at),
             "affiliation": m.affiliation, "batch": m.batch, "roles": m.roles, "source": m.source,
             "requested_at": m.created_at, "status": m.status} for m, u in rows]


class Decision(BaseModel):
    decision: str
    reason: str = Field(default="", max_length=1000)
    confirm_email: bool = False  # admin has confirmed the address another way; needs a reason, audited


@router.get("/email-status")
def email_status(ctx: Ctx = Depends(admin)):
    """Whether outgoing email is set up, and how many messages are still waiting to go out."""
    unsent = ctx.db.scalar(select(func.count(OutboundEmail.id)).where(OutboundEmail.sent_at.is_(None))) or 0
    return {"configured": mailer.configured(), "unsent": unsent}


@router.post("/memberships/{mid}/resend-verification", status_code=202)
def admin_resend_verification(mid: int, ctx: Ctx = Depends(admin)):
    m = ctx.db.get(Membership, mid)
    if not m or m.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if m.user.email_verified_at:
        raise HTTPException(409, "This email is already verified")
    if not send_verification(ctx.db, m.user):
        raise HTTPException(429, "A verification link went out in the last few minutes")
    audit(ctx.db, ctx, ctx.user.id, "email.verification_resent", "membership", m.id)
    ctx.db.commit()
    return {"sent": True, "delivery_configured": mailer.configured()}


@router.post("/memberships/{mid}/decide")
def decide_membership(mid: int, body: Decision, ctx: Ctx = Depends(admin)):
    m = ctx.db.get(Membership, mid)
    if not m or m.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if body.decision not in {"approved", "rejected"}:
        raise HTTPException(422, "Decision must be approved or rejected")
    if body.decision == "approved" and not m.user.email_verified_at:
        if not body.confirm_email:
            raise HTTPException(409, "The member has not verified their email yet")
        if len(body.reason.strip()) < 5:
            raise HTTPException(422, "Say how you confirmed this email address")
        m.user.email_verified_at = utcnow()
        audit(ctx.db, ctx, ctx.user.id, "email.verified_by_admin", "user", m.user_id, reason=body.reason)
    prev, m.status, m.decided_at = m.status, body.decision, utcnow()
    notify(ctx.db, m.user_id, "Your membership was approved. Welcome." if body.decision == "approved"
           else "Your membership request was not approved.", "/me")
    note = "" if body.confirm_email else body.reason  # the admin's confirmation note stays in the audit log
    send_email(ctx.db, m.user.email, f"Your QlickStarter membership: {body.decision}",
               note or (f"Welcome to QlickStarter. Sign in at {settings.public_base_url}/me/" if body.decision == "approved" else ""))
    if body.decision == "approved":
        award(ctx.db, ctx.tenant.id, m.user_id, "welcome", "welcome")
        maybe_award_profile(ctx.db, ctx.tenant.id, m.user)
        ref = m.user.referred_by
        if ref and ctx.db.scalar(select(Membership.id).where(Membership.user_id == ref, Membership.institution_id == ctx.tenant.id,
                                                             Membership.status == "approved")):
            award(ctx.db, ctx.tenant.id, ref, "referral", f"referral:{m.user_id}", note=f"{m.user.name} joined through your referral")
    audit(ctx.db, ctx, ctx.user.id, f"membership.{body.decision}", "membership", m.id, previous=prev, reason=body.reason)
    ctx.db.commit()
    return {"id": m.id, "status": m.status}


class RolesIn(BaseModel):
    roles: list[str]


@router.put("/memberships/{mid}/roles")
def set_roles(mid: int, body: RolesIn, ctx: Ctx = Depends(admin)):
    m = ctx.db.get(Membership, mid)
    if not m or m.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    allowed = {"mentor", "founder", "hiring", "investor", "researcher", "institution_admin", "moderator"}
    bad = set(body.roles) - allowed
    if bad:
        raise HTTPException(422, f"Unknown roles: {', '.join(sorted(bad))}")
    before, m.roles = list(m.roles or []), sorted(set(body.roles))
    audit(ctx.db, ctx, ctx.user.id, "membership.roles_changed", "membership", m.id, before=before, after=m.roles)
    ctx.db.commit()
    return {"id": m.id, "roles": m.roles}


# ---- moderation ----

@router.get("/moderation")
def queue(ctx: Ctx = Depends(admin)):
    rows = ctx.db.scalars(select(Opportunity).where(Opportunity.institution_id == ctx.tenant.id,
                                                    Opportunity.status == "submitted").order_by(Opportunity.updated_at))
    items = []
    for o in rows:
        hist = ctx.db.scalars(select(ModerationDecision).where(ModerationDecision.opportunity_id == o.id)
                              .order_by(ModerationDecision.at)).all()
        d = opp_out(o, ctx, detail=True)
        d["history"] = [{"from": h.from_status, "to": h.to_status, "reason": h.reason, "at": h.at} for h in hist]
        items.append(d)
    return items


@router.post("/opportunities/{oid}/decide")
def moderate(oid: int, body: Decision, ctx: Ctx = Depends(admin)):
    o = ctx.db.get(Opportunity, oid)
    if not o or o.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    to = {"publish": "published", "changes": "changes_requested", "reject": "rejected", "archive": "archived"}.get(body.decision)
    if not to:
        raise HTTPException(422, "Decision must be publish, changes, reject or archive")
    if to in {"changes_requested", "rejected"} and not body.reason.strip():
        raise HTTPException(422, "A reason is required")
    if to != "archived" and o.status != "submitted":
        raise HTTPException(409, f"Only submitted records can be reviewed (status is {o.status})")
    prev = o.status
    o.status, o.moderation_reason = to, body.reason.strip() or None
    if to == "published":
        o.published_at = utcnow()
        award(ctx.db, ctx.tenant.id, o.owner_id, "idea_published", f"opportunity:{o.id}",
              note=f'Published: "{o.title[:120]}"')
    ctx.db.add(ModerationDecision(opportunity_id=o.id, moderator_id=ctx.user.id, from_status=prev, to_status=to,
                                  reason=o.moderation_reason))
    words = {"published": "is now published", "changes_requested": "needs changes", "rejected": "was not approved",
             "archived": "was archived"}[to]
    notify(ctx.db, o.owner_id, f'Your submission "{o.title}" {words}.', f"/innovate/view/?id={o.id}")
    audit(ctx.db, ctx, ctx.user.id, f"opportunity.{to}", "opportunity", o.id, reason=o.moderation_reason)
    ctx.db.commit()
    return opp_out(o, ctx, detail=True)


# ---- campaigns and events ----

class CampaignIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]{3,60}$")
    title: str = Field(max_length=140)
    story: str = Field(default="", max_length=6000)
    audience: str = Field(default="", max_length=120)
    cta: str = Field(default="Sign up", max_length=80)
    starts_at: datetime | None = None
    ends_at: datetime | None = None


@router.get("/campaigns")
def list_campaigns(ctx: Ctx = Depends(admin)):
    rows = ctx.db.scalars(select(Campaign).where(Campaign.institution_id == ctx.tenant.id).order_by(Campaign.id))
    out = []
    for c in rows:
        n = ctx.db.scalar(select(func.count()).select_from(CampaignSignup).where(CampaignSignup.campaign_id == c.id))
        out.append({"id": c.id, "slug": c.slug, "title": c.title, "status": c.status, "signups": n, "updates": c.updates})
    return out


@router.post("/campaigns", status_code=201)
def create_campaign(body: CampaignIn, ctx: Ctx = Depends(admin)):
    if ctx.db.scalar(select(Campaign).where(Campaign.institution_id == ctx.tenant.id, Campaign.slug == body.slug)):
        raise HTTPException(409, "Slug already used")
    c = Campaign(institution_id=ctx.tenant.id, **body.model_dump())
    ctx.db.add(c)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "campaign.created", "campaign", c.id)
    ctx.db.commit()
    return {"id": c.id, "slug": c.slug, "status": c.status}


class StatusIn(BaseModel):
    status: str
    update: str | None = Field(default=None, max_length=2000)


@router.post("/campaigns/{cid}/status")
def campaign_status(cid: int, body: StatusIn, ctx: Ctx = Depends(admin)):
    c = ctx.db.get(Campaign, cid)
    if not c or c.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if body.status not in {"draft", "live", "closed"}:
        raise HTTPException(422, "Status must be draft, live or closed")
    c.status = body.status
    if body.update:
        c.updates = [*c.updates, {"at": utcnow().isoformat(), "text": body.update}]
    audit(ctx.db, ctx, ctx.user.id, f"campaign.{body.status}", "campaign", c.id)
    ctx.db.commit()
    return {"id": c.id, "status": c.status, "updates": c.updates}


@router.get("/campaigns/{cid}/signups.csv")
def signups_csv(cid: int, ctx: Ctx = Depends(admin)):
    c = ctx.db.get(Campaign, cid)
    if not c or c.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    rows = ctx.db.scalars(select(CampaignSignup).where(CampaignSignup.campaign_id == cid).order_by(CampaignSignup.at))
    audit(ctx.db, ctx, ctx.user.id, "campaign.exported", "campaign", cid)
    ctx.db.commit()
    return _csv([["name", "email", "source", "signed_up_at"], *[[s.name, s.email, s.source, s.at.isoformat()] for s in rows]],
                f"{c.slug}-signups.csv")


class EventIn(BaseModel):
    title: str = Field(max_length=160)
    description: str = Field(default="", max_length=6000)
    kind: str = Field(default="event", max_length=40)
    starts_at: datetime
    format: str = Field(default="virtual", max_length=80)
    location: str = Field(default="", max_length=160)
    meeting_url: str = Field(default="", max_length=300)
    capacity: int | None = Field(default=None, ge=1)
    campaign_id: int | None = None
    program_id: int | None = None  # an AI Campus / Q Bootcamp batch
    trainer_id: int | None = None
    status: str = "open"


@router.post("/events", status_code=201)
def create_event(body: EventIn, ctx: Ctx = Depends(admin)):
    if body.meeting_url and not body.meeting_url.startswith("https://"):
        raise HTTPException(422, "Meeting link must start with https://")
    prog = None
    if body.program_id:
        prog = ctx.db.get(Program, body.program_id)
        if not prog or prog.institution_id != ctx.tenant.id:
            raise HTTPException(404, "Programme not found")
    if body.trainer_id:
        t = ctx.db.get(Trainer, body.trainer_id)
        if not t or t.institution_id != ctx.tenant.id:
            raise HTTPException(404, "Trainer not found")
    data = body.model_dump()
    if prog and data["kind"] == "event":
        data["kind"] = "hackathon" if prog.kind == "hackathon" else "workshop"
    e = Event(institution_id=ctx.tenant.id, **data)
    ctx.db.add(e)
    ctx.db.flush()
    told = 0
    if prog and e.status == "open":
        from .campus import notify_waiting
        told = notify_waiting(ctx, prog, e)
    audit(ctx.db, ctx, ctx.user.id, "event.created", "event", e.id, program_id=body.program_id, notified=told)
    ctx.db.commit()
    return {"id": e.id, "status": e.status, "notified": told}


@router.post("/events/{eid}/cancel")
def cancel_event(eid: int, ctx: Ctx = Depends(admin)):
    e = ctx.db.get(Event, eid)
    if not e or e.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    e.status = "cancelled"
    regs = ctx.db.scalars(select(EventRegistration).where(EventRegistration.event_id == eid,
                                                          EventRegistration.status == "confirmed")).all()
    for r in regs:
        notify(ctx.db, r.user_id, f"Cancelled: {e.title}. We are sorry for the change.", "/events")
        send_email(ctx.db, r.user.email, f"Cancelled: {e.title}", "This event has been cancelled.")
    audit(ctx.db, ctx, ctx.user.id, "event.cancelled", "event", eid, notified=len(regs))
    ctx.db.commit()
    return {"id": e.id, "status": e.status, "notified": len(regs)}


@router.get("/events/{eid}/registrations.csv")
def registrations_csv(eid: int, ctx: Ctx = Depends(admin)):
    e = ctx.db.get(Event, eid)
    if not e or e.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    rows = ctx.db.scalars(select(EventRegistration).where(EventRegistration.event_id == eid,
                                                          EventRegistration.status == "confirmed")
                          .order_by(EventRegistration.at))
    audit(ctx.db, ctx, ctx.user.id, "event.exported", "event", eid)
    ctx.db.commit()
    return _csv([["name", "email", "registered_at"], *[[r.user.name, r.user.email, r.at.isoformat()] for r in rows]],
                f"event-{eid}-registrations.csv")


# ---- nominations ----

@router.get("/nominations")
def nominations(ctx: Ctx = Depends(admin)):
    rows = ctx.db.scalars(select(Nomination).where(Nomination.institution_id == ctx.tenant.id).order_by(Nomination.at.desc()))
    return [{"id": n.id, "kind": n.kind, "nominee_name": n.nominee_name, "nominee_org": n.nominee_org,
             "nominee_contact": n.nominee_contact, "reason": n.reason, "consent_status": n.consent_status,
             "status": n.status, "at": n.at} for n in rows]


class ConsentIn(BaseModel):
    consent: str  # confirmed | declined


@router.post("/nominations/{nid}/consent")
def nomination_consent(nid: int, body: ConsentIn, ctx: Ctx = Depends(admin)):
    n = ctx.db.get(Nomination, nid)
    if not n or n.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if body.consent not in {"confirmed", "declined"}:
        raise HTTPException(422, "Consent must be confirmed or declined")
    n.consent_status = body.consent
    if body.consent == "declined":
        n.status = "declined"
    audit(ctx.db, ctx, ctx.user.id, f"nomination.consent_{body.consent}", "nomination", n.id)
    ctx.db.commit()
    return {"id": n.id, "consent_status": n.consent_status, "status": n.status}


@router.post("/nominations/{nid}/decide")
def nomination_decide(nid: int, body: Decision, ctx: Ctx = Depends(admin)):
    n = ctx.db.get(Nomination, nid)
    if not n or n.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if body.decision not in {"approved", "declined"}:
        raise HTTPException(422, "Decision must be approved or declined")
    if body.decision == "approved" and n.consent_status != "confirmed":
        raise HTTPException(409, "The nominee has not given consent")
    n.status = body.decision
    notify(ctx.db, n.nominated_by, f"Your nomination of {n.nominee_name} was {body.decision}.", "/me")
    audit(ctx.db, ctx, ctx.user.id, f"nomination.{body.decision}", "nomination", n.id)
    ctx.db.commit()
    return {"id": n.id, "status": n.status}


@router.get("/audit")
def audit_log(ctx: Ctx = Depends(admin), limit: int = 200):
    rows = ctx.db.scalars(select(AuditEvent).where(AuditEvent.institution_id == ctx.tenant.id)
                          .order_by(AuditEvent.at.desc(), AuditEvent.id.desc()).limit(min(limit, 1000)))
    return [{"at": a.at, "actor_id": a.actor_id, "action": a.action, "entity": a.entity, "entity_id": a.entity_id,
             "detail": a.detail} for a in rows]


@router.get("/partner-enquiries")
def partner_enquiries(ctx: Ctx = Depends(admin)):
    from ..models import PartnerEnquiry
    rows = ctx.db.scalars(select(PartnerEnquiry).order_by(PartnerEnquiry.at.desc()).limit(200)).all()
    return [{"id": r.id, "org": r.org, "kind": r.kind, "name": r.name, "email": r.email, "message": r.message,
             "status": r.status, "at": r.at} for r in rows]
