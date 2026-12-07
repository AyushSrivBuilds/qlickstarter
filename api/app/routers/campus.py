"""AI Campus API: catalogue, programme pages, notify-me, trainers, corporate enquiries, certificates, my learning.

Registration for a batch uses the shared events API (POST /events/{id}/register), which handles capacity,
duplicates and the waiting list.
"""
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select

from ..campus import PAID_CHECKOUT, PILLARS, ensure_programs, fee_label, state, upcoming_sessions
from ..models import (Certificate, CorporateEnquiry, Event, EventRegistration, NotifyRequest, Opportunity, Program,
                      Trainer, utcnow)
from ..security import Ctx, admin, get_ctx, signed_in
from ..services import audit, send_email
from .auth import rate_limit

router = APIRouter(tags=["ai-campus"])


def _seats(ctx: Ctx, e: Event) -> int | None:
    if e.capacity is None:
        return None
    n = ctx.db.scalar(select(func.count()).select_from(EventRegistration)
                      .where(EventRegistration.event_id == e.id, EventRegistration.status == "confirmed")) or 0
    return max(0, e.capacity - n)


def _trainers(ctx: Ctx, ids: list[int]) -> list[dict]:
    if not ids:
        return []
    rows = ctx.db.scalars(select(Trainer).where(Trainer.id.in_(ids), Trainer.institution_id == ctx.tenant.id,
                                                Trainer.published.is_(True))).all()
    return [trainer_out(t) for t in rows]


def trainer_out(t: Trainer) -> dict:
    return {"id": t.id, "name": t.name, "headline": t.headline, "bio": t.bio, "expertise": t.expertise,
            "website": t.website}


def session_out(ctx: Ctx, e: Event, seats: int | None) -> dict:
    mine = None
    if ctx.user:
        r = ctx.db.scalar(select(EventRegistration).where(EventRegistration.event_id == e.id,
                                                          EventRegistration.user_id == ctx.user.id))
        mine = r.status if r else None
    d = {"id": e.id, "starts_at": e.starts_at, "format": e.format, "location": e.location, "capacity": e.capacity,
         "seats_left": seats, "status": e.status, "my_registration": mine,
         "trainer": (_trainers(ctx, [e.trainer_id]) or [None])[0] if e.trainer_id else None}
    if mine == "confirmed":
        d["meeting_url"] = e.meeting_url  # private joining link, registrants only
    return d


def program_out(ctx: Ctx, p: Program, detail: bool = False) -> dict:
    sessions = upcoming_sessions(ctx.db, p.id)
    seats = {s.id: _seats(ctx, s) for s in sessions}
    d = {"id": p.id, "slug": p.slug, "title": p.title, "pillar": p.pillar, "pillar_label": PILLARS.get(p.pillar, p.pillar),
         "kind": p.kind, "audience": p.audience, "roles": p.roles, "level": p.level, "duration": p.duration,
         "format": p.format, "summary": p.summary, "fee_type": p.fee_type, "fee": fee_label(p),
         "featured": p.featured, "state": state(p, sessions, seats), "certificate": p.certificate,
         "next_session": sessions[0].starts_at if sessions else None, "sessions_count": len(sessions)}
    if detail:
        registered = False
        if ctx.user:
            registered = bool(ctx.db.scalar(select(EventRegistration.id).join(Event, Event.id == EventRegistration.event_id)
                                            .where(Event.program_id == p.id, EventRegistration.user_id == ctx.user.id,
                                                   EventRegistration.status == "confirmed")))
        showcase = ctx.db.scalars(select(Opportunity).where(Opportunity.program_id == p.id,
                                                            Opportunity.institution_id == ctx.tenant.id,
                                                            Opportunity.status == "published")
                                  .order_by(Opportunity.published_at.desc()).limit(6)).all()
        if not ctx.approved:
            showcase = [o for o in showcase if o.visibility == "public"]
        d |= {"description": p.description, "outcomes": p.outcomes, "agenda": p.agenda,
              "prerequisites": p.prerequisites, "tools": p.tools, "faqs": p.faqs,
              "trainers": _trainers(ctx, p.trainer_ids or []),
              "sessions": [session_out(ctx, s, seats[s.id]) for s in sessions],
              "paid_checkout": PAID_CHECKOUT, "registered": registered,
              "resources": p.resources if registered else [], "has_resources": bool(p.resources),
              "points_reason": p.points_reason,
              "showcase": [{"id": o.id, "title": o.title, "description": o.description[:200], "owner": o.owner.name}
                           for o in showcase]}
    return d


@router.get("/programs")
def programs(ctx: Ctx = Depends(get_ctx), pillar: str = "", role: str = "", level: str = "", fee: str = "",
             q: str = "", featured: bool = False, kind: str = ""):
    ensure_programs(ctx.db, ctx.tenant.id)
    stmt = select(Program).where(Program.institution_id == ctx.tenant.id, Program.status != "draft")
    if pillar:
        stmt = stmt.where(Program.pillar.in_(pillar.split(",")))
    if level:
        stmt = stmt.where(Program.level == level)
    if fee:
        stmt = stmt.where(Program.fee_type == fee)
    if kind:
        stmt = stmt.where(Program.kind.in_(kind.split(",")))
    if featured:
        stmt = stmt.where(Program.featured.is_(True))
    rows = ctx.db.scalars(stmt.order_by(Program.sort, Program.id)).all()
    if role:
        rows = [p for p in rows if role in (p.roles or [])]
    if q.strip():
        words = [w for w in re.split(r"\W+", q.lower()) if w]
        rows = [p for p in rows if all(w in f"{p.title} {p.summary} {p.audience} {PILLARS.get(p.pillar, '')}".lower()
                                       for w in words)]
    return [program_out(ctx, p) for p in rows]


@router.get("/programs/{slug}")
def program(slug: str, ctx: Ctx = Depends(get_ctx)):
    ensure_programs(ctx.db, ctx.tenant.id)
    p = ctx.db.scalar(select(Program).where(Program.institution_id == ctx.tenant.id, Program.slug == slug,
                                            Program.status != "draft"))
    if not p:
        raise HTTPException(404, "Programme not found")
    return program_out(ctx, p, detail=True)


@router.get("/trainers")
def trainers(ctx: Ctx = Depends(get_ctx)):
    rows = ctx.db.scalars(select(Trainer).where(Trainer.institution_id == ctx.tenant.id, Trainer.published.is_(True))
                          .order_by(Trainer.name))
    return [trainer_out(t) for t in rows]


TOPICS = {"jobs", "internships", "partnerships", "back-to-class", "corporate-ai", "stories", "industry-showcase",
          "innovation-challenges", "cxo-conversations", "q-cart"}


class NotifyIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    consent: bool


def _notify_signup(ctx: Ctx, topic: str, body: NotifyIn, what: str) -> dict:
    if not body.consent:
        raise HTTPException(422, "Please agree to be contacted about this")
    email = body.email.lower()
    if not ctx.db.scalar(select(NotifyRequest.id).where(NotifyRequest.institution_id == ctx.tenant.id,
                                                        NotifyRequest.topic == topic, NotifyRequest.email == email)):
        ctx.db.add(NotifyRequest(institution_id=ctx.tenant.id, topic=topic, name=body.name.strip(), email=email,
                                 user_id=ctx.user.id if ctx.user else None))
        send_email(ctx.db, email, f"We'll let you know: {what}",
                   f"Thanks, {body.name.strip()}. We'll email you when {what} opens. This is a one-off notice, "
                   "not a newsletter subscription.")
        ctx.db.commit()
    return {"message": f"Thank you. We'll email you when {what} opens."}


@router.post("/programs/{slug}/notify", status_code=202, dependencies=[Depends(rate_limit)])
def program_notify(slug: str, body: NotifyIn, ctx: Ctx = Depends(get_ctx)):
    ensure_programs(ctx.db, ctx.tenant.id)
    p = ctx.db.scalar(select(Program).where(Program.institution_id == ctx.tenant.id, Program.slug == slug,
                                            Program.status != "draft"))
    if not p:
        raise HTTPException(404, "Programme not found")
    return _notify_signup(ctx, f"program:{slug}", body, f"a batch of {p.title}")


@router.post("/notify/{topic}", status_code=202, dependencies=[Depends(rate_limit)])
def topic_notify(topic: str, body: NotifyIn, ctx: Ctx = Depends(get_ctx)):
    if topic not in TOPICS:
        raise HTTPException(404, "Unknown topic")
    return _notify_signup(ctx, topic, body, topic.replace("-", " ").replace("q cart", "Q Cart").capitalize())


class CorporateIn(BaseModel):
    company: str = Field(min_length=2, max_length=160)
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    role: str = Field(default="", max_length=120)
    team_size: str = Field(default="", max_length=40)
    goals: str = Field(default="", max_length=2000)
    format: str = Field(default="", max_length=40)
    consent: bool


@router.post("/corporate-enquiries", status_code=202, dependencies=[Depends(rate_limit)])
def corporate_enquiry(body: CorporateIn, ctx: Ctx = Depends(get_ctx)):
    """A company asking about AI training for its team. Goes to the admin queue; never subscribes anyone to marketing."""
    if not body.consent:
        raise HTTPException(422, "Please agree to be contacted about your enquiry")
    data = body.model_dump(exclude={"consent"})
    data["email"] = data["email"].lower()
    ctx.db.add(CorporateEnquiry(institution_id=ctx.tenant.id, **data))
    send_email(ctx.db, data["email"], "We received your AI Campus training enquiry",
               f"Thanks, {body.name.strip()}. Our team will reply within five working days.")
    ctx.db.commit()
    return {"message": "Thank you. We'll reply within five working days."}


@router.get("/certificates/{code}")
def verify_certificate(code: str, ctx: Ctx = Depends(get_ctx)):
    """Public verification of a completion certificate by its code. Shows only name, programme and date."""
    c = ctx.db.scalar(select(Certificate).where(Certificate.code == code.strip().upper()))
    if not c or c.revoked:
        raise HTTPException(404, "No valid certificate has this code")
    return {"code": c.code, "name": c.user.name, "program": c.program.title, "issued_at": c.issued_at,
            "kind": "Completion certificate", "note": "Confirms attendance of a QlickStarter AI Campus programme. "
            "It is not an accredited qualification."}


@router.get("/me/learning")
def my_learning(ctx: Ctx = Depends(signed_in)):
    regs = ctx.db.execute(select(EventRegistration, Event).join(Event, Event.id == EventRegistration.event_id)
                          .where(EventRegistration.user_id == ctx.user.id, Event.institution_id == ctx.tenant.id,
                                 EventRegistration.status != "cancelled").order_by(Event.starts_at.desc())).all()
    progs = {p.id: p for p in ctx.db.scalars(select(Program).where(Program.institution_id == ctx.tenant.id))}
    certs = ctx.db.scalars(select(Certificate).where(Certificate.user_id == ctx.user.id,
                                                     Certificate.institution_id == ctx.tenant.id, Certificate.revoked.is_(False))
                           .order_by(Certificate.issued_at.desc())).all()
    built = {o.program_id for o in ctx.db.scalars(select(Opportunity).where(Opportunity.owner_id == ctx.user.id,
                                                                            Opportunity.program_id.is_not(None)))}
    interests = ctx.db.scalars(select(NotifyRequest).where(NotifyRequest.institution_id == ctx.tenant.id,
                                                           NotifyRequest.email == ctx.user.email.lower())).all()
    out_regs = []
    for r, e in regs:
        p = progs.get(e.program_id) if e.program_id else None
        d = {"event_id": e.id, "title": e.title, "starts_at": e.starts_at, "format": e.format, "location": e.location,
             "status": r.status, "kind": e.kind, "program": {"slug": p.slug, "title": p.title} if p else None}
        if r.status == "confirmed":
            d["meeting_url"] = e.meeting_url
            if p:
                d["resources"] = p.resources
        out_regs.append(d)
    return {"registrations": out_regs,
            "certificates": [{"code": c.code, "program": c.program.title, "slug": c.program.slug,
                              "program_id": c.program_id, "issued_at": c.issued_at,
                              "showcased": c.program_id in built} for c in certs],
            "interests": [{"topic": n.topic, "at": n.at} for n in interests]}


# ---------------- admin ----------------

class ProgramIn(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    pillar: str = Field(pattern="^(literacy|business|agents|entrepreneurship)$")
    kind: str = Field(default="workshop", pattern="^(workshop|bootcamp|hackathon|course)$")
    audience: str = Field(default="", max_length=160)
    roles: list[str] = Field(default=[], max_length=8)
    level: str = Field(default="beginner", pattern="^(beginner|intermediate|advanced)$")
    duration: str = Field(default="", max_length=40)
    format: str = Field(default="Live online", max_length=40)
    summary: str = Field(default="", max_length=400)
    description: str = Field(default="", max_length=6000)
    outcomes: list[str] = Field(default=[], max_length=12)
    agenda: list[str] = Field(default=[], max_length=20)
    prerequisites: str = Field(default="", max_length=400)
    tools: list[str] = Field(default=[], max_length=12)
    faqs: list[dict] = Field(default=[], max_length=12)
    resources: list[dict] = Field(default=[], max_length=20)
    fee_type: str = Field(default="tbc", pattern="^(free|paid|tbc)$")
    price_inr: int | None = Field(default=None, ge=0, le=500000)
    trainer_ids: list[int] = Field(default=[], max_length=6)
    certificate: bool = True
    points_reason: str = Field(default="workshop_attended", max_length=40)
    status: str = Field(default="interest", pattern="^(draft|interest|soon|open|completed)$")
    featured: bool = False
    sort: int = 100


class ProgramPatch(BaseModel):
    model_config = {"extra": "forbid"}
    title: str | None = Field(default=None, min_length=3, max_length=160)
    pillar: str | None = Field(default=None, pattern="^(literacy|business|agents|entrepreneurship)$")
    audience: str | None = Field(default=None, max_length=160)
    level: str | None = Field(default=None, pattern="^(beginner|intermediate|advanced)$")
    duration: str | None = Field(default=None, max_length=40)
    format: str | None = Field(default=None, max_length=40)
    summary: str | None = Field(default=None, max_length=400)
    description: str | None = Field(default=None, max_length=6000)
    outcomes: list[str] | None = Field(default=None, max_length=12)
    agenda: list[str] | None = Field(default=None, max_length=20)
    prerequisites: str | None = Field(default=None, max_length=400)
    tools: list[str] | None = Field(default=None, max_length=12)
    resources: list[dict] | None = Field(default=None, max_length=20)
    fee_type: str | None = Field(default=None, pattern="^(free|paid|tbc)$")
    price_inr: int | None = Field(default=None, ge=0, le=500000)
    trainer_ids: list[int] | None = Field(default=None, max_length=6)
    certificate: bool | None = None
    status: str | None = Field(default=None, pattern="^(draft|interest|soon|open|completed)$")
    featured: bool | None = None


def _check_resources(res: list[dict] | None):
    for r in res or []:
        if not str(r.get("title", "")).strip() or not str(r.get("url", "")).startswith("https://"):
            raise HTTPException(422, "Each resource needs a title and an https:// link")


def _slug(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:70] or "programme"


@router.get("/admin/programs")
def admin_programs(ctx: Ctx = Depends(admin)):
    ensure_programs(ctx.db, ctx.tenant.id)
    rows = ctx.db.scalars(select(Program).where(Program.institution_id == ctx.tenant.id).order_by(Program.sort, Program.id))
    out = []
    for p in rows:
        waiting = ctx.db.scalar(select(func.count()).select_from(NotifyRequest).where(
            NotifyRequest.institution_id == ctx.tenant.id, NotifyRequest.topic == f"program:{p.slug}")) or 0
        out.append(program_out(ctx, p) | {"status": p.status, "price_inr": p.price_inr, "trainer_ids": p.trainer_ids,
                                          "resources": p.resources, "interested": waiting,
                                          "points_reason": p.points_reason})
    return out


@router.post("/admin/programs", status_code=201)
def create_program(body: ProgramIn, ctx: Ctx = Depends(admin)):
    _check_resources(body.resources)
    slug = _slug(body.title)
    if ctx.db.scalar(select(Program.id).where(Program.institution_id == ctx.tenant.id, Program.slug == slug)):
        raise HTTPException(409, "A programme with this title already exists")
    p = Program(institution_id=ctx.tenant.id, slug=slug, **body.model_dump())
    ctx.db.add(p)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "program.created", "program", p.id, title=p.title)
    ctx.db.commit()
    return program_out(ctx, p)


@router.patch("/admin/programs/{pid}")
def edit_program(pid: int, body: ProgramPatch, ctx: Ctx = Depends(admin)):
    p = ctx.db.get(Program, pid)
    if not p or p.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    data = body.model_dump(exclude_unset=True)
    _check_resources(data.get("resources"))
    if data.get("fee_type") == "paid" and not (data.get("price_inr") or p.price_inr):
        raise HTTPException(422, "Set an approved price before marking a programme as paid")
    for k, v in data.items():
        setattr(p, k, v)
    audit(ctx.db, ctx, ctx.user.id, "program.updated", "program", p.id, fields=sorted(data))
    ctx.db.commit()
    return program_out(ctx, p)


class TrainerIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    headline: str = Field(default="", max_length=160)
    bio: str = Field(default="", max_length=3000)
    expertise: list[str] = Field(default=[], max_length=10)
    website: str = Field(default="", max_length=200)
    published: bool = False


@router.get("/admin/trainers")
def admin_trainers(ctx: Ctx = Depends(admin)):
    rows = ctx.db.scalars(select(Trainer).where(Trainer.institution_id == ctx.tenant.id).order_by(Trainer.name))
    return [trainer_out(t) | {"published": t.published} for t in rows]


@router.post("/admin/trainers", status_code=201)
def create_trainer(body: TrainerIn, ctx: Ctx = Depends(admin)):
    if body.website and not body.website.startswith("https://"):
        raise HTTPException(422, "Website must start with https://")
    t = Trainer(institution_id=ctx.tenant.id, **body.model_dump())
    ctx.db.add(t)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "trainer.created", "trainer", t.id, name=t.name)
    ctx.db.commit()
    return trainer_out(t) | {"published": t.published}


@router.patch("/admin/trainers/{tid}")
def edit_trainer(tid: int, body: TrainerIn, ctx: Ctx = Depends(admin)):
    t = ctx.db.get(Trainer, tid)
    if not t or t.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    for k, v in body.model_dump().items():
        setattr(t, k, v)
    audit(ctx.db, ctx, ctx.user.id, "trainer.updated", "trainer", t.id)
    ctx.db.commit()
    return trainer_out(t) | {"published": t.published}


@router.get("/admin/notify-requests")
def admin_notify(ctx: Ctx = Depends(admin), topic: str = ""):
    q = select(NotifyRequest).where(NotifyRequest.institution_id == ctx.tenant.id)
    if topic:
        q = q.where(NotifyRequest.topic == topic)
    rows = ctx.db.scalars(q.order_by(NotifyRequest.at.desc()).limit(1000))
    return [{"id": n.id, "topic": n.topic, "name": n.name, "email": n.email, "at": n.at,
             "notified_at": n.notified_at} for n in rows]


@router.get("/admin/corporate-enquiries")
def admin_corporate(ctx: Ctx = Depends(admin)):
    rows = ctx.db.scalars(select(CorporateEnquiry).where(CorporateEnquiry.institution_id == ctx.tenant.id)
                          .order_by(CorporateEnquiry.at.desc()).limit(500))
    return [{"id": c.id, "company": c.company, "name": c.name, "email": c.email, "role": c.role,
             "team_size": c.team_size, "goals": c.goals, "format": c.format, "status": c.status, "at": c.at}
            for c in rows]


class StatusIn(BaseModel):
    status: str = Field(pattern="^(new|contacted|closed)$")


@router.post("/admin/corporate-enquiries/{cid}/status")
def corporate_status(cid: int, body: StatusIn, ctx: Ctx = Depends(admin)):
    c = ctx.db.get(CorporateEnquiry, cid)
    if not c or c.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    c.status = body.status
    audit(ctx.db, ctx, ctx.user.id, "corporate_enquiry.status", "corporate_enquiry", c.id, status=body.status)
    ctx.db.commit()
    return {"id": c.id, "status": c.status}


def notify_waiting(ctx: Ctx, p: Program, e: Event, cap: int = 200) -> int:
    """Email people who asked to hear about this programme when a batch opens. Each person is told once."""
    rows = ctx.db.scalars(select(NotifyRequest).where(NotifyRequest.institution_id == ctx.tenant.id,
                                                      NotifyRequest.topic == f"program:{p.slug}",
                                                      NotifyRequest.notified_at.is_(None)).limit(cap)).all()
    from ..config import settings
    for n in rows:
        send_email(ctx.db, n.email, f"Registration is open: {p.title}",
                   f"Hello {n.name},\n\nA new batch of {p.title} is open for registration.\n"
                   f"{e.starts_at:%d %b %Y}, {e.format}\n\n{settings.public_base_url}/ai-campus/program/?slug={p.slug}\n\n"
                   "You asked us to tell you once. We won't email you about this again.")
        n.notified_at = utcnow()
    return len(rows)
