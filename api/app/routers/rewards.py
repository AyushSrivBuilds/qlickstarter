"""Rewards and Play: Q Points wallet, World Tour quiz, artisan wheel, Q Bootcamp and Q Cart redemptions."""
import random
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from ..models import (Event, EventRegistration, GamePlay, Membership, PointsEntry, Profile, Redemption, Reward,
                      Program, RewardRule, User, utcnow)
from ..play_data import CLUSTERS, COUNTRIES, QUESTION_KINDS
from ..rewards import RULES, LIMITS, all_rules, award, balance, ensure_catalog, voucher_code
from ..campus import issue_certificate
from ..security import Ctx, admin, get_ctx, member, signed_in
from ..services import audit, notify, send_email

router = APIRouter(tags=["rewards"])
IST = timezone(timedelta(hours=5, minutes=30))
QUIZ_LEN = 5


def today() -> str:
    """Games reset at midnight India time."""
    return datetime.now(IST).strftime("%Y-%m-%d")


# ---------------- wallet ----------------

def _redemption_out(r: Redemption, me_id: int) -> dict:
    return {"id": r.id, "reward": r.reward.title, "kind": r.reward.kind, "cost": r.cost, "code": r.code,
            "status": r.status, "at": r.at, "message": r.message,
            "gift_to": r.recipient.name if r.recipient_id != r.user_id else None,
            "gift_from": r.user.name if r.recipient_id == me_id and r.user_id != me_id else None}


@router.get("/me/wallet")
def wallet(ctx: Ctx = Depends(signed_in)):
    tid, uid = ctx.tenant.id, ctx.user.id
    entries = ctx.db.scalars(select(PointsEntry).where(PointsEntry.institution_id == tid, PointsEntry.user_id == uid)
                             .order_by(PointsEntry.at.desc(), PointsEntry.id.desc()).limit(30)).all()
    earned = ctx.db.scalar(select(func.coalesce(func.sum(PointsEntry.delta), 0)).where(
        PointsEntry.institution_id == tid, PointsEntry.user_id == uid, PointsEntry.delta > 0)) or 0
    reds = ctx.db.scalars(select(Redemption).where(Redemption.institution_id == tid,
                                                   (Redemption.user_id == uid) | (Redemption.recipient_id == uid))
                          .order_by(Redemption.at.desc())).all()
    done = set(ctx.db.scalars(select(PointsEntry.reason).where(PointsEntry.institution_id == tid,
                                                               PointsEntry.user_id == uid)).all())
    return {"balance": balance(ctx.db, tid, uid), "earned": earned, "can_redeem": ctx.approved,
            "entries": [{"delta": e.delta, "reason": e.reason, "note": e.note, "at": e.at} for e in entries],
            "redemptions": [_redemption_out(r, uid) for r in reds],
            "rules": [{"reason": r["reason"], "points": r["points"], "label": r["label"], "link": r["link"],
                       "daily_limit": r["daily_limit"],
                       "done": r["reason"] in done and r["reason"] in ("welcome", "profile_complete")}
                      for r in all_rules(ctx.db, tid) if r["active"] and r["points"] > 0]}


@router.get("/me/wallet/history")
def wallet_history(ctx: Ctx = Depends(signed_in), page: int = 1, per_page: int = 50):
    """Full transaction history, newest first."""
    per_page = max(1, min(per_page, 100))
    page = max(1, page)
    tid, uid = ctx.tenant.id, ctx.user.id
    q = select(PointsEntry).where(PointsEntry.institution_id == tid, PointsEntry.user_id == uid)
    total = ctx.db.scalar(select(func.count()).select_from(q.subquery())) or 0
    rows = ctx.db.scalars(q.order_by(PointsEntry.at.desc(), PointsEntry.id.desc())
                          .offset((page - 1) * per_page).limit(per_page)).all()
    return {"total": total, "page": page, "per_page": per_page,
            "items": [{"id": e.id, "delta": e.delta, "reason": e.reason, "note": e.note, "at": e.at} for e in rows]}


@router.get("/me/referral")
def my_referral(ctx: Ctx = Depends(member)):
    """A member's personal referral code. Points arrive only when the referred person is verified."""
    u = ctx.user
    if not u.referral_code:
        code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8))
        while ctx.db.scalar(select(User.id).where(User.referral_code == code)):
            code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8))
        u.referral_code = code
        ctx.db.commit()
    referred = ctx.db.scalar(select(func.count()).select_from(User).where(User.referred_by == u.id)) or 0
    verified = ctx.db.scalar(select(func.count()).select_from(PointsEntry).where(
        PointsEntry.institution_id == ctx.tenant.id, PointsEntry.user_id == u.id, PointsEntry.reason == "referral")) or 0
    return {"code": u.referral_code, "joined": referred, "verified": verified}


@router.get("/play/leaderboard")
def leaderboard(ctx: Ctx = Depends(member)):
    """Top earners in this hub. Spending doesn't lower your rank. Hidden profiles are left out."""
    rows = ctx.db.execute(
        select(User.id, User.name, func.sum(PointsEntry.delta).label("pts"))
        .join(PointsEntry, PointsEntry.user_id == User.id).join(Profile, Profile.user_id == User.id)
        .join(Membership, (Membership.user_id == User.id) & (Membership.institution_id == ctx.tenant.id))
        .where(PointsEntry.institution_id == ctx.tenant.id, PointsEntry.delta > 0, Profile.visibility == "members",
               Membership.status == "approved")
        .group_by(User.id, User.name).order_by(func.sum(PointsEntry.delta).desc(), User.id).limit(10)).all()
    return [{"rank": i + 1, "id": r.id, "name": r.name, "points": int(r.pts), "me": r.id == ctx.user.id}
            for i, r in enumerate(rows)]


# ---------------- World Tour quiz ----------------

def _make_quiz(rng: random.Random) -> list[dict]:
    qs = []
    for i, c in enumerate(rng.sample(COUNTRIES, QUIZ_LEN)):
        kinds = [k for k in QUESTION_KINDS if c.get(k)]
        kind = rng.choice(kinds)
        pool = sorted({o[kind] for o in COUNTRIES if o.get(kind) and o[kind] != c[kind]})
        options = rng.sample(pool, 3) + [c[kind]]
        rng.shuffle(options)
        qs.append({"id": i, "country": c["code"], "flag": c["flag"], "kind": kind,
                   "prompt": QUESTION_KINDS[kind].format(name=("the " if c.get("the") else "") + c["name"]), "options": options, "answer": c[kind]})
    return qs


def _public(qs: list[dict]) -> list[dict]:
    return [{k: v for k, v in q.items() if k != "answer"} for q in qs]


def _play(ctx: Ctx, game: str) -> GamePlay | None:
    return ctx.db.scalar(select(GamePlay).where(GamePlay.institution_id == ctx.tenant.id,
                                                GamePlay.user_id == ctx.user.id, GamePlay.game == game,
                                                GamePlay.day == today()))


def _new_play(ctx: Ctx, game: str, state: dict) -> GamePlay:
    p = GamePlay(institution_id=ctx.tenant.id, user_id=ctx.user.id, game=game, day=today(), state=state)
    ctx.db.add(p)
    try:
        ctx.db.commit()
    except IntegrityError:  # a parallel request created today's play first
        ctx.db.rollback()
        p = _play(ctx, game)
    return p


@router.get("/play/world-tour/countries")
def countries():
    return [{k: v for k, v in c.items()} for c in COUNTRIES]


@router.post("/play/world-tour/start")
def quiz_start(ctx: Ctx = Depends(member)):
    p = _play(ctx, "world-tour")
    if p and p.finished:
        return {"finished": True, "score": p.score, "results": p.state.get("results", []), "day": p.day}
    if not p:
        p = _new_play(ctx, "world-tour", {"questions": _make_quiz(random.Random(secrets.randbits(64)))})
    return {"finished": False, "day": p.day, "questions": _public(p.state["questions"])}


class QuizIn(BaseModel):
    answers: dict[int, str] = Field(max_length=QUIZ_LEN)


@router.post("/play/world-tour/finish")
def quiz_finish(body: QuizIn, ctx: Ctx = Depends(member)):
    p = _play(ctx, "world-tour")
    if not p:
        raise HTTPException(409, "Start today's tour first")
    if p.finished:
        raise HTTPException(409, "You've already played today. A new tour opens at midnight India time.")
    results, right = [], 0
    for q in p.state["questions"]:
        given = body.answers.get(q["id"])
        ok = given == q["answer"]
        right += ok
        results.append({"id": q["id"], "flag": q["flag"], "prompt": q["prompt"], "given": given,
                        "answer": q["answer"], "correct": ok})
    p.finished, p.score = True, right
    p.state = {**p.state, "results": results}
    pts = award(ctx.db, ctx.tenant.id, ctx.user.id, "world_tour", f"world-tour:{p.day}",
                units=right, note=f"World Tour quiz: {right} of {QUIZ_LEN} correct")
    ctx.db.commit()
    return {"finished": True, "score": right, "points": pts, "results": results,
            "balance": balance(ctx.db, ctx.tenant.id, ctx.user.id)}


# ---------------- Artisan cluster wheel ----------------

@router.get("/play/artisan-wheel")
def wheel():
    return CLUSTERS


@router.post("/play/artisan-wheel/spin")
def spin(ctx: Ctx = Depends(member)):
    """The server picks the cluster. One paid spin a day; later spins land on the same cluster."""
    p = _play(ctx, "artisan-wheel")
    if p:
        return {"index": p.state["index"], "cluster": CLUSTERS[p.state["index"]], "points": 0, "again": True,
                "balance": balance(ctx.db, ctx.tenant.id, ctx.user.id)}
    i = secrets.randbelow(len(CLUSTERS))
    p = _new_play(ctx, "artisan-wheel", {"index": i})
    i = p.state["index"]
    pts = award(ctx.db, ctx.tenant.id, ctx.user.id, "artisan_wheel", f"artisan-wheel:{p.day}",
                note=f"Artisan wheel: discovered {CLUSTERS[i]['craft']}")
    p.finished, p.score = True, pts
    ctx.db.commit()
    return {"index": i, "cluster": CLUSTERS[i], "points": pts, "again": False,
            "balance": balance(ctx.db, ctx.tenant.id, ctx.user.id)}


@router.get("/play/today")
def play_today(ctx: Ctx = Depends(member)):
    q, w = _play(ctx, "world-tour"), _play(ctx, "artisan-wheel")
    return {"day": today(), "world_tour": {"played": bool(q and q.finished), "score": q.score if q else None},
            "artisan_wheel": {"played": bool(w), "index": w.state["index"] if w else None}}


# ---------------- rewards catalogue and redemption ----------------

def reward_out(r: Reward, redeemed: int) -> dict:
    left = None if r.stock is None else max(0, r.stock - redeemed)
    return {"id": r.id, "slug": r.slug, "kind": r.kind, "title": r.title, "description": r.description,
            "stage": r.stage, "cost": r.cost, "giftable": r.giftable, "partner": r.partner, "status": r.status,
            "left": left}


def _redeemed(ctx: Ctx, rid: int) -> int:
    return ctx.db.scalar(select(func.count()).select_from(Redemption)
                         .where(Redemption.reward_id == rid, Redemption.status != "cancelled")) or 0


@router.get("/rewards")
def rewards(ctx: Ctx = Depends(get_ctx), kind: str = ""):
    ensure_catalog(ctx.db, ctx.tenant.id)
    stmt = select(Reward).where(Reward.institution_id == ctx.tenant.id, Reward.status != "paused")
    if kind:
        stmt = stmt.where(Reward.kind.in_(kind.split(",")))
    return [reward_out(r, _redeemed(ctx, r.id)) for r in ctx.db.scalars(stmt.order_by(Reward.sort, Reward.id))]


class RedeemIn(BaseModel):
    gift_to: int | None = None  # a verified member of this hub
    message: str = Field(default="", max_length=300)


@router.post("/rewards/{rid}/redeem", status_code=201)
def redeem(rid: int, body: RedeemIn, ctx: Ctx = Depends(member)):
    # Lock the member's row so two parallel redemptions can't spend the same points (Postgres; SQLite serialises).
    ctx.db.scalar(select(User).where(User.id == ctx.user.id).with_for_update())
    r = ctx.db.get(Reward, rid)
    if not r or r.institution_id != ctx.tenant.id or r.status == "paused":
        raise HTTPException(404, "Reward not found")
    if r.status != "live":
        raise HTTPException(409, "This reward opens once the partner offer is confirmed")
    if r.stock is not None and _redeemed(ctx, r.id) >= r.stock:
        raise HTTPException(409, "This reward is out of stock")
    recipient = ctx.user
    if body.gift_to and body.gift_to != ctx.user.id:
        if not r.giftable:
            raise HTTPException(422, "This reward can't be gifted")
        m = ctx.db.scalar(select(Membership).where(Membership.user_id == body.gift_to,
                                                   Membership.institution_id == ctx.tenant.id,
                                                   Membership.status == "approved"))
        if not m:
            raise HTTPException(404, "You can gift only to verified members of this hub")
        recipient = ctx.db.get(User, body.gift_to)
    bal = balance(ctx.db, ctx.tenant.id, ctx.user.id)
    if bal < r.cost:
        raise HTTPException(409, f"You need {r.cost - bal} more Q Points for this reward")
    code = voucher_code()
    while ctx.db.scalar(select(Redemption.id).where(Redemption.code == code)):
        code = voucher_code()
    red = Redemption(institution_id=ctx.tenant.id, user_id=ctx.user.id, recipient_id=recipient.id, reward_id=r.id,
                     cost=r.cost, code=code, message=body.message.strip())
    ctx.db.add(red)
    ctx.db.flush()
    ctx.db.add(PointsEntry(institution_id=ctx.tenant.id, user_id=ctx.user.id, delta=-r.cost, reason="redeemed",
                           ref=f"redeem:{red.id}", note=f"Redeemed: {r.title}"))
    send_email(ctx.db, ctx.user.email, f"Your QlickStarter reward: {r.title}",
               f"Code {code}\n{r.title}\n\nThe hub team will be in touch about delivery or your seat."
               + (f"\nGifted to {recipient.name}." if recipient.id != ctx.user.id else ""))
    if recipient.id != ctx.user.id:
        notify(ctx.db, recipient.id, f"{ctx.user.name} sent you a gift: {r.title}", "/me/#wallet")
        send_email(ctx.db, recipient.email, f"{ctx.user.name} sent you a gift on QlickStarter",
                   f"{r.title}\nCode {code}\n{red.message}\n\nThe hub team will contact you about delivery.")
    audit(ctx.db, ctx, ctx.user.id, "reward.redeemed", "reward", r.id, code=code, gift_to=recipient.id)
    ctx.db.commit()
    return {**_redemption_out(red, ctx.user.id), "balance": balance(ctx.db, ctx.tenant.id, ctx.user.id)}


# ---------------- admin ----------------

@router.get("/admin/rewards")
def admin_rewards(ctx: Ctx = Depends(admin)):
    ensure_catalog(ctx.db, ctx.tenant.id)
    rows = ctx.db.scalars(select(Reward).where(Reward.institution_id == ctx.tenant.id).order_by(Reward.sort, Reward.id))
    return [reward_out(r, _redeemed(ctx, r.id)) | {"stock": r.stock, "redeemed": _redeemed(ctx, r.id)} for r in rows]


class RewardIn(BaseModel):
    kind: str = Field(pattern="^(bootcamp|merch|voucher|perk)$")
    title: str = Field(min_length=3, max_length=140)
    description: str = Field(default="", max_length=1000)
    stage: str = Field(default="all", pattern="^(start|scale|sustain|all)$")
    cost: int = Field(ge=10, le=100000)
    stock: int | None = Field(default=None, ge=0)
    giftable: bool = False
    partner: str = Field(default="", max_length=120)
    status: str = Field(default="pending-partner", pattern="^(live|pending-partner|paused)$")


@router.post("/admin/rewards", status_code=201)
def create_reward(body: RewardIn, ctx: Ctx = Depends(admin)):
    r = Reward(institution_id=ctx.tenant.id, slug=f"custom-{secrets.token_hex(4)}", **body.model_dump())
    ctx.db.add(r)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "reward.created", "reward", r.id, title=r.title, status=r.status)
    ctx.db.commit()
    return reward_out(r, 0)


class RewardPatch(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=140)
    description: str | None = Field(default=None, max_length=1000)
    cost: int | None = Field(default=None, ge=10, le=100000)
    stock: int | None = Field(default=None, ge=0)
    clear_stock: bool = False
    giftable: bool | None = None
    partner: str | None = Field(default=None, max_length=120)
    status: str | None = Field(default=None, pattern="^(live|pending-partner|paused)$")


@router.patch("/admin/rewards/{rid}")
def edit_reward(rid: int, body: RewardPatch, ctx: Ctx = Depends(admin)):
    r = ctx.db.get(Reward, rid)
    if not r or r.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    data = body.model_dump(exclude_none=True)
    if data.pop("clear_stock", False):
        r.stock = None
    for k, v in data.items():
        setattr(r, k, v)
    audit(ctx.db, ctx, ctx.user.id, "reward.updated", "reward", r.id, **{k: v for k, v in data.items()})
    ctx.db.commit()
    return reward_out(r, _redeemed(ctx, r.id))


@router.get("/admin/redemptions")
def admin_redemptions(ctx: Ctx = Depends(admin), status: str = "issued"):
    rows = ctx.db.scalars(select(Redemption).where(Redemption.institution_id == ctx.tenant.id,
                                                   Redemption.status == status).order_by(Redemption.at.desc()).limit(500))
    return [{**_redemption_out(r, 0), "member": r.user.name, "email": r.user.email,
             "recipient": r.recipient.name, "recipient_email": r.recipient.email} for r in rows]


class RedemptionStatusIn(BaseModel):
    status: str = Field(pattern="^(fulfilled|cancelled)$")


@router.post("/admin/redemptions/{red_id}/status")
def redemption_status(red_id: int, body: RedemptionStatusIn, ctx: Ctx = Depends(admin)):
    r = ctx.db.get(Redemption, red_id)
    if not r or r.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if r.status != "issued":
        raise HTTPException(409, f"This redemption is already {r.status}")
    r.status = body.status
    if body.status == "cancelled":  # refund through the ledger, never by editing history
        ctx.db.add(PointsEntry(institution_id=r.institution_id, user_id=r.user_id, delta=r.cost, reason="refund",
                               ref=f"refund:{r.id}", note=f"Refund: {r.reward.title}"))
        notify(ctx.db, r.user_id, f"Your {r.reward.title} redemption was cancelled and {r.cost} Q Points refunded.",
               "/me/#wallet")
    else:
        notify(ctx.db, r.recipient_id, f"Delivered: {r.reward.title} ({r.code})", "/me/#wallet")
    audit(ctx.db, ctx, ctx.user.id, f"redemption.{body.status}", "redemption", r.id, code=r.code)
    ctx.db.commit()
    return {"id": r.id, "status": r.status}


class AdjustIn(BaseModel):
    user_id: int
    delta: int = Field(ge=-5000, le=5000)
    note: str = Field(min_length=5, max_length=200)


@router.post("/admin/points")
def adjust_points(body: AdjustIn, ctx: Ctx = Depends(admin)):
    """A logged manual correction, for example points for an offline event. Every adjustment needs a reason."""
    if body.delta == 0:
        raise HTTPException(422, "Enter a non-zero amount")
    if not ctx.db.scalar(select(Membership.id).where(Membership.user_id == body.user_id,
                                                     Membership.institution_id == ctx.tenant.id)):
        raise HTTPException(404, "Not a member of this hub")
    ctx.db.add(PointsEntry(institution_id=ctx.tenant.id, user_id=body.user_id, delta=body.delta, reason="adjustment",
                           ref=f"adjust:{secrets.token_hex(8)}", note=body.note.strip()))
    notify(ctx.db, body.user_id, f"{body.delta:+d} Q Points: {body.note.strip()}", "/me/#wallet")
    audit(ctx.db, ctx, ctx.user.id, "points.adjusted", "user", body.user_id, delta=body.delta, note=body.note)
    ctx.db.commit()
    return {"balance": balance(ctx.db, ctx.tenant.id, body.user_id)}


@router.get("/admin/events/{eid}/registrations")
def registrations(eid: int, ctx: Ctx = Depends(admin)):
    e = ctx.db.get(Event, eid)
    if not e or e.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    rows = ctx.db.scalars(select(EventRegistration).where(EventRegistration.event_id == eid,
                                                          EventRegistration.status == "confirmed")).all()
    paid = set(ctx.db.scalars(select(PointsEntry.user_id).where(PointsEntry.institution_id == ctx.tenant.id,
                                                                PointsEntry.ref == f"event:{eid}")).all())
    return [{"user_id": r.user_id, "name": r.user.name, "email": r.user.email, "attended": r.user_id in paid}
            for r in rows]


class AttendanceIn(BaseModel):
    user_ids: list[int] = Field(max_length=2000)


@router.post("/admin/events/{eid}/attendance")
def attendance(eid: int, body: AttendanceIn, ctx: Ctx = Depends(admin)):
    """Mark who attended. Only confirmed registrants earn, once per event, and only after it has started."""
    e = ctx.db.get(Event, eid)
    if not e or e.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    starts = e.starts_at if e.starts_at.tzinfo else e.starts_at.replace(tzinfo=timezone.utc)
    if starts > utcnow():
        raise HTTPException(409, "Attendance can be marked once the event has started")
    regs = set(ctx.db.scalars(select(EventRegistration.user_id).where(EventRegistration.event_id == eid,
                                                                      EventRegistration.status == "confirmed")).all())
    prog = ctx.db.get(Program, e.program_id) if e.program_id else None
    reason = prog.points_reason if prog else ("hackathon" if e.kind == "hackathon" else "event_attended")
    if reason not in RULES:
        reason = "event_attended"
    paid = certs = 0
    for uid in sorted(set(body.user_ids) & regs):
        already = ctx.db.scalar(select(PointsEntry.id).where(PointsEntry.institution_id == ctx.tenant.id,
                                                             PointsEntry.user_id == uid, PointsEntry.ref == f"event:{eid}"))
        if not already:
            # The ref is written even when a rule pays 0 points, so attendance is recorded exactly once.
            got = award(ctx.db, ctx.tenant.id, uid, reason, f"event:{eid}", note=f"Attended {e.title}")
            if not got:
                ctx.db.add(PointsEntry(institution_id=ctx.tenant.id, user_id=uid, delta=0, reason=reason,
                                       ref=f"event:{eid}", note=f"Attended {e.title}"))
            paid += 1
        if prog and prog.certificate and issue_certificate(ctx.db, ctx.tenant.id, uid, prog, e):
            certs += 1
    audit(ctx.db, ctx, ctx.user.id, "event.attendance", "event", eid, marked=paid, certificates=certs)
    ctx.db.commit()
    return {"marked": paid, "certificates": certs, "ignored": len(set(body.user_ids) - regs)}


class ReverseIn(BaseModel):
    note: str = Field(min_length=5, max_length=200)


@router.post("/admin/points/{entry_id}/reverse")
def reverse_points(entry_id: int, body: ReverseIn, ctx: Ctx = Depends(admin)):
    """Reverse one award (for example points paid for activity later found to be invalid). Logged and one-time."""
    e = ctx.db.get(PointsEntry, entry_id)
    if not e or e.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Not found")
    if e.delta <= 0 or e.reason in ("redeemed", "reversal", "refund"):
        raise HTTPException(409, "Only awards can be reversed. Cancel a redemption to refund it.")
    if ctx.db.scalar(select(PointsEntry.id).where(PointsEntry.ref == f"reverse:{e.id}",
                                                  PointsEntry.institution_id == ctx.tenant.id)):
        raise HTTPException(409, "This award has already been reversed")
    ctx.db.add(PointsEntry(institution_id=e.institution_id, user_id=e.user_id, delta=-e.delta, reason="reversal",
                           ref=f"reverse:{e.id}", note=f"Reversed: {body.note.strip()}"[:200]))
    notify(ctx.db, e.user_id, f"-{e.delta} Q Points reversed: {body.note.strip()}", "/me/#wallet")
    audit(ctx.db, ctx, ctx.user.id, "points.reversed", "points_entry", e.id, user_id=e.user_id, delta=-e.delta,
          note=body.note)
    ctx.db.commit()
    return {"balance": balance(ctx.db, ctx.tenant.id, e.user_id)}


@router.get("/admin/points/ledger")
def admin_ledger(ctx: Ctx = Depends(admin), user_id: int | None = None, limit: int = 100):
    q = select(PointsEntry).where(PointsEntry.institution_id == ctx.tenant.id)
    if user_id:
        q = q.where(PointsEntry.user_id == user_id)
    rows = ctx.db.scalars(q.order_by(PointsEntry.at.desc(), PointsEntry.id.desc()).limit(min(limit, 500))).all()
    names = {u.id: u.name for u in ctx.db.scalars(select(User).where(User.id.in_({r.user_id for r in rows})))}
    reversed_ids = {int(r.ref.split(":")[1]) for r in rows if r.reason == "reversal"}
    return [{"id": r.id, "user_id": r.user_id, "name": names.get(r.user_id, ""), "delta": r.delta, "reason": r.reason,
             "note": r.note, "at": r.at, "reversed": r.id in reversed_ids} for r in rows]


@router.get("/admin/reward-rules")
def get_rules(ctx: Ctx = Depends(admin)):
    return all_rules(ctx.db, ctx.tenant.id)


class RuleIn(BaseModel):
    points: int = Field(ge=0, le=10000)
    daily_limit: int | None = Field(default=None, ge=0, le=100)
    lifetime_limit: int | None = Field(default=None, ge=0, le=100000)
    active: bool = True


@router.put("/admin/reward-rules/{reason}")
def set_rule(reason: str, body: RuleIn, ctx: Ctx = Depends(admin)):
    """Change an earning rule for this hub. Past awards are never recalculated."""
    if reason not in RULES:
        raise HTTPException(404, "Unknown rule")
    r = ctx.db.scalar(select(RewardRule).where(RewardRule.institution_id == ctx.tenant.id, RewardRule.reason == reason))
    if not r:
        r = RewardRule(institution_id=ctx.tenant.id, reason=reason, points=body.points)
        ctx.db.add(r)
    before = {"points": r.points, "daily_limit": r.daily_limit, "lifetime_limit": r.lifetime_limit, "active": r.active}
    r.points, r.daily_limit, r.lifetime_limit, r.active = body.points, body.daily_limit, body.lifetime_limit, body.active
    audit(ctx.db, ctx, ctx.user.id, "reward_rule.updated", "reward_rule", None, reason=reason, before=before,
          after=body.model_dump())
    ctx.db.commit()
    return [x for x in all_rules(ctx.db, ctx.tenant.id) if x["reason"] == reason][0]


@router.delete("/admin/reward-rules/{reason}")
def reset_rule(reason: str, ctx: Ctx = Depends(admin)):
    r = ctx.db.scalar(select(RewardRule).where(RewardRule.institution_id == ctx.tenant.id, RewardRule.reason == reason))
    if r:
        ctx.db.delete(r)
        audit(ctx.db, ctx, ctx.user.id, "reward_rule.reset", "reward_rule", None, reason=reason)
        ctx.db.commit()
    return {"ok": True}


@router.get("/points/rules")
def public_rules(ctx: Ctx = Depends(get_ctx)):
    """How to earn Q Points in this hub, for public pages. Values come from the hub's configured rules."""
    return [{"reason": r["reason"], "label": r["label"], "points": r["points"], "link": r["link"],
             "daily_limit": r["daily_limit"]} for r in all_rules(ctx.db, ctx.tenant.id) if r["active"] and r["points"] > 0]
