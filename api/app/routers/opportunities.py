"""FR-03 unified opportunity model, FR-04 lifecycle, FR-05 expressions of interest, FR-14/15 enrichment and matching."""
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select

from ..models import Dismissal, InterestRequest, Opportunity, Program, ResourceNeed, User, utcnow
from ..security import Ctx, get_ctx, member, signed_in
from ..services import audit, match_reasons, notify, send_email, suggest
from ..rewards import award

router = APIRouter(tags=["innovation"])

TYPES = {"idea", "project", "startup", "enterprise"}
MATERIAL = {"title", "description", "type", "problem", "objectives", "website", "founders"}
ACTIVE = ("pending", "clarify", "accepted")


def can_view(ctx: Ctx, o: Opportunity) -> bool:
    if o.institution_id != ctx.tenant.id:
        return False
    if ctx.user and (o.owner_id == ctx.user.id or ctx.is_admin):
        return True
    return o.status == "published" and (o.visibility == "public" or ctx.approved)


def out(o: Opportunity, ctx: Ctx | None = None, detail: bool = False) -> dict:
    d = {"id": o.id, "type": o.type, "title": o.title, "description": o.description, "industry": o.industry,
         "stage": o.stage, "tags": o.tags, "needs": [{"id": n.id, "label": n.label} for n in o.needs],
         "owner": {"id": o.owner_id, "name": o.owner.name}, "status": o.status, "visibility": o.visibility,
         "published_at": o.published_at, "updated_at": o.updated_at, "program_id": o.program_id}
    if detail:
        d.update(problem=o.problem, objectives=o.objectives, collaboration=o.collaboration, timeline=o.timeline,
                 website=o.website, founders=o.founders)
        if ctx and ctx.user and (ctx.user.id == o.owner_id or ctx.is_admin):
            d["moderation_reason"] = o.moderation_reason
    return d


@router.get("/opportunities")
def list_published(ctx: Ctx = Depends(get_ctx), q: str = "", type: str = "", industry: str = "", need: str = "",
                   stage: str = "", limit: int = Query(50, le=200), offset: int = 0):
    stmt = select(Opportunity).where(Opportunity.institution_id == ctx.tenant.id, Opportunity.status == "published")
    if not ctx.approved:
        stmt = stmt.where(Opportunity.visibility == "public")
    if type:
        stmt = stmt.where(Opportunity.type.in_(type.split(",")))
    if stage:
        stmt = stmt.where(Opportunity.stage == stage)
    if industry:
        stmt = stmt.where(Opportunity.industry == industry)
    rows = ctx.db.scalars(stmt.order_by(Opportunity.published_at.desc())).all()
    ql, nl = q.lower(), need.lower()
    items = [o for o in rows
             if (not ql or ql in " ".join([o.title, o.description, o.industry, *o.tags]).lower())
             and (not nl or any(nl in n.label.lower() for n in o.needs))]
    return {"total": len(items), "items": [out(o) for o in items[offset:offset + limit]]}


@router.get("/opportunities/{oid}")
def get_one(oid: int, ctx: Ctx = Depends(get_ctx)):
    o = ctx.db.get(Opportunity, oid)
    if not o or not can_view(ctx, o):
        raise HTTPException(404, "Not found")  # private records are indistinguishable from missing ones
    return out(o, ctx, detail=True)


class OppIn(BaseModel):
    type: str
    title: str = Field(min_length=3, max_length=140)
    description: str = Field(min_length=10, max_length=4000)
    industry: str = Field(default="", max_length=80)
    stage: str = Field(default="concept", max_length=40)
    tags: list[str] = Field(default=[], max_length=12)
    problem: str = Field(default="", max_length=3000)
    objectives: str = Field(default="", max_length=3000)
    collaboration: str = Field(default="", max_length=120)
    timeline: str = Field(default="", max_length=120)
    website: str = Field(default="", max_length=200)
    founders: str = Field(default="", max_length=200)
    visibility: str = "members"
    needs: list[str] = Field(default=[], max_length=10)
    program_id: int | None = None  # what you built in an AI Campus programme


class OppPatch(BaseModel):
    type: str | None = None
    title: str | None = Field(default=None, min_length=3, max_length=140)
    description: str | None = Field(default=None, min_length=10, max_length=4000)
    industry: str | None = Field(default=None, max_length=80)
    stage: str | None = Field(default=None, max_length=40)
    tags: list[str] | None = Field(default=None, max_length=12)
    problem: str | None = Field(default=None, max_length=3000)
    objectives: str | None = Field(default=None, max_length=3000)
    collaboration: str | None = Field(default=None, max_length=120)
    timeline: str | None = Field(default=None, max_length=120)
    website: str | None = Field(default=None, max_length=200)
    founders: str | None = Field(default=None, max_length=200)
    visibility: str | None = None
    needs: list[str] | None = Field(default=None, max_length=10)


def _validate(data: dict):
    if "type" in data and data["type"] not in TYPES:
        raise HTTPException(422, "Type must be idea, project, startup or enterprise")
    if "visibility" in data and data["visibility"] not in {"public", "members"}:
        raise HTTPException(422, "Visibility must be public or members")
    if data.get("website") and not data["website"].startswith("https://"):
        raise HTTPException(422, "Website must start with https://")


@router.post("/opportunities", status_code=201)
def create(body: OppIn, ctx: Ctx = Depends(member)):
    data = body.model_dump()
    _validate(data)
    needs = data.pop("needs")
    if data.get("program_id") and not ctx.db.scalar(select(Program.id).where(Program.id == data["program_id"],
                                                                            Program.institution_id == ctx.tenant.id)):
        raise HTTPException(404, "Programme not found")
    o = Opportunity(institution_id=ctx.tenant.id, owner_id=ctx.user.id, status="draft", **data)
    o.needs = [ResourceNeed(label=n.strip()[:120]) for n in needs if n.strip()]
    ctx.db.add(o)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "opportunity.created", "opportunity", o.id)
    ctx.db.commit()
    return out(o, ctx, detail=True)


def _owned(ctx: Ctx, oid: int) -> Opportunity:
    o = ctx.db.get(Opportunity, oid)
    if not o or o.institution_id != ctx.tenant.id or o.owner_id != ctx.user.id:
        raise HTTPException(404, "Not found")
    return o


@router.patch("/opportunities/{oid}")
def edit(oid: int, body: OppPatch, ctx: Ctx = Depends(member)):
    o = _owned(ctx, oid)
    if o.status in {"rejected", "archived"}:
        raise HTTPException(409, "This record can no longer be edited")
    data = body.model_dump(exclude_none=True)
    _validate(data)
    material = any(k in MATERIAL and getattr(o, k) != v for k, v in data.items() if k != "needs")
    if "needs" in data:
        labels = [n.strip()[:120] for n in data.pop("needs") if n.strip()]
        keep = {n.label: n for n in o.needs}
        o.needs = [keep.get(l) or ResourceNeed(label=l) for l in labels]
    for k, v in data.items():
        setattr(o, k, v)
    if o.status == "published" and material:
        o.status = "submitted"  # material edits go back to review (FR-04)
        audit(ctx.db, ctx, ctx.user.id, "opportunity.resubmitted_after_edit", "opportunity", o.id)
    ctx.db.commit()
    return out(o, ctx, detail=True)


@router.post("/opportunities/{oid}/submit")
def submit(oid: int, ctx: Ctx = Depends(member)):
    o = _owned(ctx, oid)
    if o.status not in {"draft", "changes_requested"}:
        raise HTTPException(409, f"Cannot submit from status {o.status}")
    if not o.needs:
        raise HTTPException(422, "Add at least one resource need before submitting")
    o.status = "submitted"
    audit(ctx.db, ctx, ctx.user.id, "opportunity.submitted", "opportunity", o.id)
    ctx.db.commit()
    return out(o, ctx, detail=True)


@router.post("/opportunities/{oid}/archive")
def archive(oid: int, ctx: Ctx = Depends(member)):
    o = _owned(ctx, oid)
    o.status = "archived"
    audit(ctx.db, ctx, ctx.user.id, "opportunity.archived", "opportunity", o.id)
    ctx.db.commit()
    return out(o, ctx, detail=True)


@router.get("/me/opportunities")
def mine(ctx: Ctx = Depends(signed_in)):
    rows = ctx.db.scalars(select(Opportunity).where(Opportunity.owner_id == ctx.user.id,
                                                    Opportunity.institution_id == ctx.tenant.id)
                          .order_by(Opportunity.updated_at.desc()))
    return [out(o, ctx, detail=True) for o in rows]


class SuggestIn(BaseModel):
    text: str = Field(max_length=6000)


@router.post("/assist/suggest-tags")
def assist(body: SuggestIn, ctx: Ctx = Depends(member)):
    """FR-14: suggestions are returned, never saved; the owner reviews and applies them."""
    return suggest(body.text)


# ---------------- expressions of interest (FR-05) ----------------

class InterestIn(BaseModel):
    need_id: int | None = None
    message: str = Field(min_length=10, max_length=1500)


def interest_out(i: InterestRequest, viewer_id: int) -> dict:
    d = {"id": i.id, "opportunity": {"id": i.opportunity_id, "title": i.opportunity.title},
         "need": i.need.label if i.need else None, "message": i.message, "status": i.status,
         "response": i.response, "requester": {"id": i.requester_id, "name": i.requester.name},
         "created_at": i.created_at, "updated_at": i.updated_at,
         "milestone_at": i.milestone_at, "milestone_note": i.milestone_note,
         "can_confirm_milestone": i.status == "accepted" and not i.milestone_at and viewer_id == i.opportunity.owner_id}
    if i.status == "accepted":
        # Contact exchange only after acceptance; each side sees the other's email.
        other = i.opportunity.owner if viewer_id == i.requester_id else i.requester
        d["contact"] = {"name": other.name, "email": other.email}
    return d


@router.post("/opportunities/{oid}/interests", status_code=201)
def express_interest(oid: int, body: InterestIn, ctx: Ctx = Depends(member)):
    o = ctx.db.get(Opportunity, oid)
    if not o or not can_view(ctx, o) or o.status != "published":
        raise HTTPException(404, "Not found")
    if o.owner_id == ctx.user.id:
        raise HTTPException(409, "You own this record")
    if body.need_id and body.need_id not in {n.id for n in o.needs}:
        raise HTTPException(422, "Unknown resource need")
    dup = ctx.db.scalar(select(InterestRequest).where(InterestRequest.opportunity_id == oid,
                                                      InterestRequest.requester_id == ctx.user.id,
                                                      InterestRequest.status.in_(ACTIVE)))
    if dup:
        raise HTTPException(409, "You already have an active request on this record")
    i = InterestRequest(opportunity_id=oid, need_id=body.need_id, requester_id=ctx.user.id, message=body.message)
    ctx.db.add(i)
    ctx.db.flush()
    notify(ctx.db, o.owner_id, f"{ctx.user.name} expressed interest in {o.title}", f"/me#interest-{i.id}")
    send_email(ctx.db, o.owner.email, f"New interest in {o.title}", "Sign in to QlickStarter to respond.")
    audit(ctx.db, ctx, ctx.user.id, "interest.created", "interest", i.id, opportunity=oid)
    ctx.db.commit()
    return interest_out(i, ctx.user.id)


@router.get("/me/interests")
def my_interests(ctx: Ctx = Depends(signed_in)):
    sent = ctx.db.scalars(select(InterestRequest).where(InterestRequest.requester_id == ctx.user.id)
                          .order_by(InterestRequest.created_at.desc())).all()
    received = ctx.db.scalars(select(InterestRequest).join(Opportunity)
                              .where(Opportunity.owner_id == ctx.user.id)
                              .order_by(InterestRequest.created_at.desc())).all()
    return {"sent": [interest_out(i, ctx.user.id) for i in sent],
            "received": [interest_out(i, ctx.user.id) for i in received]}


class RespondIn(BaseModel):
    action: str  # accept | decline | clarify
    message: str = Field(default="", max_length=1500)


@router.post("/interests/{iid}/respond")
def respond(iid: int, body: RespondIn, ctx: Ctx = Depends(member)):
    i = ctx.db.get(InterestRequest, iid)
    if not i or i.opportunity.owner_id != ctx.user.id:
        raise HTTPException(404, "Not found")
    if i.status not in {"pending", "clarify"}:
        raise HTTPException(409, "This request has already been answered")
    to = {"accept": "accepted", "decline": "declined", "clarify": "clarify"}.get(body.action)
    if not to:
        raise HTTPException(422, "Action must be accept, decline or clarify")
    if to == "clarify" and not body.message.strip():
        raise HTTPException(422, "Add your question")
    i.status, i.response = to, body.message.strip() or None
    words = {"accepted": "accepted", "declined": "declined", "clarify": "asked a question about"}[to]
    notify(ctx.db, i.requester_id, f"{ctx.user.name} {words} your interest in {i.opportunity.title}", "/me")
    if to == "accepted":
        award(ctx.db, ctx.tenant.id, i.requester_id, "intro_accepted", f"interest:{i.id}",
              note=f"Introduction accepted: {i.opportunity.title[:120]}")
    audit(ctx.db, ctx, ctx.user.id, f"interest.{to}", "interest", i.id)
    ctx.db.commit()
    return interest_out(i, ctx.user.id)


class ReplyIn(BaseModel):
    message: str = Field(min_length=2, max_length=1500)


@router.post("/interests/{iid}/reply")
def reply_to_question(iid: int, body: ReplyIn, ctx: Ctx = Depends(member)):
    i = ctx.db.get(InterestRequest, iid)
    if not i or i.requester_id != ctx.user.id:
        raise HTTPException(404, "Not found")
    if i.status != "clarify":
        raise HTTPException(409, "No question is waiting for an answer")
    i.message = f"{i.message}\n\nReply: {body.message}"
    i.status = "pending"
    notify(ctx.db, i.opportunity.owner_id, f"{ctx.user.name} answered your question on {i.opportunity.title}", "/me")
    ctx.db.commit()
    return interest_out(i, ctx.user.id)


@router.post("/interests/{iid}/withdraw")
def withdraw(iid: int, ctx: Ctx = Depends(member)):
    i = ctx.db.get(InterestRequest, iid)
    if not i or i.requester_id != ctx.user.id:
        raise HTTPException(404, "Not found")
    i.status = "withdrawn"
    ctx.db.commit()
    return interest_out(i, ctx.user.id)


# ---------------- matching (FR-15) ----------------

@router.get("/me/matches")
def matches(ctx: Ctx = Depends(member)):
    p = ctx.user.profile
    terms = [*p.skills, *p.interests]
    dismissed = set(ctx.db.scalars(select(Dismissal.opportunity_id).where(Dismissal.user_id == ctx.user.id)))
    rows = ctx.db.scalars(select(Opportunity).where(Opportunity.institution_id == ctx.tenant.id,
                                                    Opportunity.status == "published",
                                                    Opportunity.owner_id != ctx.user.id)).all()
    ranked = []
    for o in rows:
        if o.id in dismissed:
            continue
        why = match_reasons(terms, o)
        if why:
            ranked.append({"opportunity": out(o), "score": len(why), "reasons": why})
    ranked.sort(key=lambda r: -r["score"])
    return ranked[:20]


@router.post("/me/matches/{oid}/dismiss")
def dismiss(oid: int, ctx: Ctx = Depends(member)):
    if not ctx.db.scalar(select(Dismissal).where(Dismissal.user_id == ctx.user.id, Dismissal.opportunity_id == oid)):
        ctx.db.add(Dismissal(user_id=ctx.user.id, opportunity_id=oid))
        ctx.db.commit()
    return {"ok": True}


class MilestoneIn(BaseModel):
    note: str = Field(min_length=5, max_length=300)


@router.post("/interests/{iid}/milestone")
def confirm_milestone(iid: int, body: MilestoneIn, ctx: Ctx = Depends(member)):
    """The owner confirms that an accepted collaborator delivered a milestone. Pays the collaborator once."""
    i = ctx.db.get(InterestRequest, iid)
    if not i or i.opportunity.owner_id != ctx.user.id or i.opportunity.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if i.status != "accepted":
        raise HTTPException(409, "Only accepted collaborations can have milestones")
    if i.milestone_at:
        raise HTTPException(409, "A milestone has already been confirmed for this collaboration")
    i.milestone_at, i.milestone_note = utcnow(), body.note.strip()
    award(ctx.db, ctx.tenant.id, i.requester_id, "collab_milestone", f"milestone:{i.id}",
          note=f"Milestone confirmed: {i.opportunity.title[:120]}")
    notify(ctx.db, i.requester_id, f"{ctx.user.name} confirmed your milestone on {i.opportunity.title}", "/me/#collaborations")
    audit(ctx.db, ctx, ctx.user.id, "interest.milestone", "interest", i.id)
    ctx.db.commit()
    return interest_out(i, ctx.user.id)


@router.get("/needs")
def open_needs(ctx: Ctx = Depends(get_ctx), q: str = "", limit: int = Query(60, le=200)):
    """Find Collaborators: every open resource need on published records the viewer may see."""
    stmt = select(Opportunity).where(Opportunity.institution_id == ctx.tenant.id, Opportunity.status == "published")
    if not ctx.approved:
        stmt = stmt.where(Opportunity.visibility == "public")
    ql = q.lower().strip()
    items = []
    for o in ctx.db.scalars(stmt.order_by(Opportunity.published_at.desc())):
        for n in o.needs:
            if not ql or ql in f"{n.label} {o.title} {o.industry}".lower():
                items.append({"need": {"id": n.id, "label": n.label}, "opportunity": {"id": o.id, "title": o.title,
                              "type": o.type, "industry": o.industry, "stage": o.stage, "owner": o.owner.name}})
    return {"total": len(items), "items": items[:limit]}
