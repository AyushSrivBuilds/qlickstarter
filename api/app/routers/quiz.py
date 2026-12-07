"""Q Quiz: category quizzes, the daily featured quiz, history, leaderboards, achievements and time-bound challenges.

Questions and answers stay on the server; the browser sees only the options. Each category can be played once a day
(India time), and Q Points for quizzes are capped by the reward rules, so repeat attempts never pay twice.
The World Tour quiz (/play) is part of Q Quiz and keeps its own endpoints.
"""
import random
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from ..campus import ensure_programs
from ..models import (Certificate, EventRegistration, GamePlay, InterestRequest, Membership, Opportunity, PointsEntry,
                      Profile, Program, QuizChallenge, User, utcnow)
from ..quiz_data import AI_CATEGORIES, BANK, CATEGORIES, PILLAR_FOR
from ..rewards import award, balance
from ..security import Ctx, admin, get_ctx, member
from ..services import audit, notify
from .rewards import today

router = APIRouter(tags=["q-quiz"])
QUIZ_LEN = 5


def featured_category(day: str | None = None) -> str:
    d = datetime.strptime(day or today(), "%Y-%m-%d").toordinal()
    keys = list(CATEGORIES)
    return keys[d % len(keys)]


def _questions(rng: random.Random, cat: str) -> list[dict]:
    qs = []
    for i, q in enumerate(rng.sample(BANK[cat], min(QUIZ_LEN, len(BANK[cat])))):
        opts = list(q["options"])
        rng.shuffle(opts)
        qs.append({"id": i, "prompt": q["q"], "options": opts, "answer": q["answer"], "explain": q["explain"]})
    return qs


def _public(qs: list[dict]) -> list[dict]:
    return [{"id": q["id"], "prompt": q["prompt"], "options": q["options"]} for q in qs]


def _score(qs: list[dict], answers: dict[int, str]) -> tuple[int, list[dict]]:
    right, results = 0, []
    for q in qs:
        given = answers.get(q["id"])
        ok = given == q["answer"]
        right += ok
        results.append({"id": q["id"], "prompt": q["prompt"], "given": given, "answer": q["answer"], "correct": ok,
                        "explain": q["explain"]})
    return right, results


def _get_play(ctx: Ctx, game: str, day: str) -> GamePlay | None:
    return ctx.db.scalar(select(GamePlay).where(GamePlay.institution_id == ctx.tenant.id, GamePlay.user_id == ctx.user.id,
                                                GamePlay.game == game, GamePlay.day == day))


def _new_play(ctx: Ctx, game: str, day: str, state: dict) -> GamePlay:
    from sqlalchemy.exc import IntegrityError
    p = GamePlay(institution_id=ctx.tenant.id, user_id=ctx.user.id, game=game, day=day, state=state)
    ctx.db.add(p)
    try:
        ctx.db.commit()
    except IntegrityError:
        ctx.db.rollback()
        p = _get_play(ctx, game, day)
    return p


def next_step(ctx: Ctx, cat: str) -> dict:
    """The contextual next action after a quiz (engagement flywheel)."""
    pillar = PILLAR_FOR.get(cat)
    if pillar:
        ensure_programs(ctx.db, ctx.tenant.id)
        p = ctx.db.scalar(select(Program).where(Program.institution_id == ctx.tenant.id, Program.pillar == pillar,
                                                Program.status != "draft")
                          .order_by(Program.featured.desc(), Program.sort))
        if p:
            return {"label": f"Go deeper: {p.title}", "text": p.summary, "href": f"/ai-campus/program/?slug={p.slug}"}
    return {"label": "Try another category", "text": "Five more questions, and more Q Points while today's limit lasts.",
            "href": "/community/quiz/"}


@router.get("/quiz")
def overview(ctx: Ctx = Depends(get_ctx)):
    day = today()
    played: dict[str, int] = {}
    if ctx.user:
        for p in ctx.db.scalars(select(GamePlay).where(GamePlay.institution_id == ctx.tenant.id,
                                                       GamePlay.user_id == ctx.user.id, GamePlay.day == day,
                                                       GamePlay.finished.is_(True))):
            played[p.game] = p.score
    now = utcnow()
    chs = ctx.db.scalars(select(QuizChallenge).where(QuizChallenge.institution_id == ctx.tenant.id)
                         .order_by(QuizChallenge.ends_at.desc()).limit(10)).all()
    return {"day": day, "featured": featured_category(day), "quiz_length": QUIZ_LEN,
            "categories": [{"key": k, "label": v, "questions": len(BANK[k]), "ai": k in AI_CATEGORIES,
                            "played_today": f"quiz:{k}" in played, "score": played.get(f"quiz:{k}")}
                           for k, v in CATEGORIES.items()],
            "world_tour": {"played_today": "world-tour" in played, "score": played.get("world-tour")},
            "challenges": [challenge_out(c, now) for c in chs]}


def challenge_out(c: QuizChallenge, now: datetime) -> dict:
    s = c.starts_at if c.starts_at.tzinfo else c.starts_at.replace(tzinfo=timezone.utc)
    e = c.ends_at if c.ends_at.tzinfo else c.ends_at.replace(tzinfo=timezone.utc)
    phase = "closed" if c.status == "closed" or e < now else ("upcoming" if s > now else "live")
    return {"id": c.id, "title": c.title, "category": c.category, "category_label": CATEGORIES.get(c.category, c.category),
            "starts_at": s, "ends_at": e, "phase": phase, "winners": len(c.winner_ids or [])}


class AnswersIn(BaseModel):
    answers: dict[int, str] = Field(max_length=QUIZ_LEN)


@router.post("/quiz/{cat}/start")
def start(cat: str, ctx: Ctx = Depends(member)):
    if cat not in BANK:
        raise HTTPException(404, "Unknown category")
    day = today()
    p = _get_play(ctx, f"quiz:{cat}", day)
    if p and p.finished:
        return {"finished": True, "score": p.score, "results": p.state.get("results", []), "day": day,
                "next": next_step(ctx, cat)}
    if not p:
        p = _new_play(ctx, f"quiz:{cat}", day, {"questions": _questions(random.Random(secrets.randbits(64)), cat)})
    return {"finished": False, "day": day, "category": CATEGORIES[cat], "questions": _public(p.state["questions"])}


@router.post("/quiz/{cat}/finish")
def finish(cat: str, body: AnswersIn, ctx: Ctx = Depends(member)):
    if cat not in BANK:
        raise HTTPException(404, "Unknown category")
    day = today()
    p = _get_play(ctx, f"quiz:{cat}", day)
    if not p:
        raise HTTPException(409, "Start the quiz first")
    if p.finished:
        raise HTTPException(409, "You've already played this category today. It opens again at midnight India time.")
    right, results = _score(p.state["questions"], body.answers)
    p.finished, p.score = True, right
    p.state = {**p.state, "results": results}
    # Completion pays only for a genuine attempt (at least one correct answer), once per category per day.
    pts = award(ctx.db, ctx.tenant.id, ctx.user.id, "quiz_complete", f"quiz:{cat}:{day}",
                note=f"Q Quiz, {CATEGORIES[cat]}: {right} of {len(results)}") if right else 0
    ctx.db.commit()
    return {"finished": True, "score": right, "of": len(results), "points": pts, "results": results,
            "balance": balance(ctx.db, ctx.tenant.id, ctx.user.id), "next": next_step(ctx, cat)}


@router.get("/quiz/history")
def history(ctx: Ctx = Depends(member)):
    rows = ctx.db.scalars(select(GamePlay).where(GamePlay.institution_id == ctx.tenant.id, GamePlay.user_id == ctx.user.id,
                                                 GamePlay.finished.is_(True),
                                                 GamePlay.game.like("quiz:%") | (GamePlay.game == "world-tour")
                                                 | GamePlay.game.like("challenge:%"))
                          .order_by(GamePlay.at.desc()).limit(60)).all()
    out = []
    for p in rows:
        kind, _, key = p.game.partition(":")
        label = "World Tour" if p.game == "world-tour" else CATEGORIES.get(key, "Challenge") if kind == "quiz" else "Challenge"
        out.append({"game": p.game, "label": label, "day": p.day, "score": p.score,
                    "of": len(p.state.get("questions", [])) or QUIZ_LEN, "results": p.state.get("results", [])})
    return out


@router.get("/quiz/leaderboard")
def quiz_leaderboard(ctx: Ctx = Depends(member), days: int = 7):
    """Correct answers across Q Quiz plays in the last N days. Hidden profiles are left out."""
    since = (datetime.now(timezone.utc) - timedelta(days=max(1, min(days, 90))))
    rows = ctx.db.execute(
        select(User.id, User.name, func.sum(GamePlay.score).label("s"), func.count(GamePlay.id).label("n"))
        .join(GamePlay, GamePlay.user_id == User.id).join(Profile, Profile.user_id == User.id)
        .join(Membership, (Membership.user_id == User.id) & (Membership.institution_id == ctx.tenant.id))
        .where(GamePlay.institution_id == ctx.tenant.id, GamePlay.finished.is_(True), GamePlay.at >= since,
               GamePlay.game.like("quiz:%") | (GamePlay.game == "world-tour"), Profile.visibility == "members",
               Membership.status == "approved")
        .group_by(User.id, User.name).order_by(func.sum(GamePlay.score).desc(), User.id).limit(20)).all()
    return [{"rank": i + 1, "id": r.id, "name": r.name, "correct": int(r.s or 0), "quizzes": r.n, "me": r.id == ctx.user.id}
            for i, r in enumerate(rows)]


# ---------------- achievements (derived from verified activity, never stored separately) ----------------

BADGES = [
    ("first-quiz", "First quiz", "Finished your first Q Quiz", "quiz"),
    ("quiz-10", "Quiz regular", "Finished 10 quizzes", "quiz"),
    ("perfect", "Perfect score", "Answered every question right in a quiz", "quiz"),
    ("ai-explorer", "AI explorer", "Played all three AI quiz categories", "quiz"),
    ("challenge-winner", "Challenge winner", "Won a time-bound Q Quiz challenge", "quiz"),
    ("learner", "AI Campus learner", "Attended an AI Campus programme", "learn"),
    ("certified", "Certificate earned", "Received a completion certificate", "learn"),
    ("builder", "Builder", "Had a project or venture approved for the showcase", "build"),
    ("showcased-learning", "Learned and built", "Showcased a project from an AI Campus programme", "build"),
    ("collaborator", "Collaborator", "Had a collaboration request accepted", "collab"),
    ("mentor", "Mentor", "Completed a verified mentoring call", "collab"),
    ("points-500", "500 Q Points", "Earned 500 Q Points in total", "points"),
    ("points-2000", "2,000 Q Points", "Earned 2,000 Q Points in total", "points"),
]


def achievements_for(ctx: Ctx, uid: int) -> list[dict]:
    tid = ctx.tenant.id
    plays = ctx.db.scalars(select(GamePlay).where(GamePlay.institution_id == tid, GamePlay.user_id == uid,
                                                  GamePlay.finished.is_(True))).all()
    quiz_plays = [p for p in plays if p.game.startswith("quiz:") or p.game == "world-tour" or p.game.startswith("challenge:")]
    reasons = {r for r in ctx.db.scalars(select(PointsEntry.reason).where(PointsEntry.institution_id == tid,
                                                                         PointsEntry.user_id == uid))}
    earned = ctx.db.scalar(select(func.coalesce(func.sum(PointsEntry.delta), 0)).where(
        PointsEntry.institution_id == tid, PointsEntry.user_id == uid, PointsEntry.delta > 0)) or 0
    certs = ctx.db.scalar(select(func.count()).select_from(Certificate).where(Certificate.user_id == uid,
                                                                             Certificate.institution_id == tid)) or 0
    showcased = ctx.db.scalar(select(func.count()).select_from(Opportunity).where(
        Opportunity.owner_id == uid, Opportunity.program_id.is_not(None), Opportunity.status == "published")) or 0
    perfect = any(p.score and p.score >= len(p.state.get("questions", [])) > 0 for p in quiz_plays)
    ai_played = {p.game.split(":")[1] for p in plays if p.game.startswith("quiz:")} & AI_CATEGORIES
    have = {
        "first-quiz": len(quiz_plays) >= 1, "quiz-10": len(quiz_plays) >= 10, "perfect": perfect,
        "ai-explorer": ai_played == AI_CATEGORIES, "challenge-winner": "quiz_challenge_winner" in reasons,
        "learner": bool(reasons & {"ai_literacy_attended", "agent_bootcamp_completed", "workshop_attended", "hackathon"}),
        "certified": certs > 0, "builder": "idea_published" in reasons, "showcased-learning": showcased > 0,
        "collaborator": "intro_accepted" in reasons, "mentor": "mentor_call" in reasons,
        "points-500": earned >= 500, "points-2000": earned >= 2000,
    }
    return [{"key": k, "title": t, "description": d, "group": g, "earned": have[k]} for k, t, d, g in BADGES]


@router.get("/me/achievements")
def my_achievements(ctx: Ctx = Depends(member)):
    items = achievements_for(ctx, ctx.user.id)
    return {"earned": sum(i["earned"] for i in items), "total": len(items), "items": items}


# ---------------- time-bound challenges ----------------

def _challenge(ctx: Ctx, cid: int) -> QuizChallenge:
    c = ctx.db.get(QuizChallenge, cid)
    if not c or c.institution_id != ctx.tenant.id:
        raise HTTPException(404, "Challenge not found")
    return c


@router.post("/quiz/challenges/{cid}/start")
def challenge_start(cid: int, ctx: Ctx = Depends(member)):
    c = _challenge(ctx, cid)
    info = challenge_out(c, utcnow())
    p = _get_play(ctx, f"challenge:{cid}", "challenge")
    if p and p.finished:
        return {"finished": True, "score": p.score, "results": p.state.get("results", []), "challenge": info}
    if info["phase"] != "live":
        raise HTTPException(409, "This challenge is not open right now")
    if not p:  # everyone gets the same questions, so the leaderboard is fair
        p = _new_play(ctx, f"challenge:{cid}", "challenge",
                      {"questions": _questions(random.Random(cid * 7919), c.category), "started": utcnow().isoformat()})
    return {"finished": False, "challenge": info, "questions": _public(p.state["questions"])}


@router.post("/quiz/challenges/{cid}/finish")
def challenge_finish(cid: int, body: AnswersIn, ctx: Ctx = Depends(member)):
    c = _challenge(ctx, cid)
    p = _get_play(ctx, f"challenge:{cid}", "challenge")
    if not p:
        raise HTTPException(409, "Start the challenge first")
    if p.finished:
        raise HTTPException(409, "You've already played this challenge")
    ends = c.ends_at if c.ends_at.tzinfo else c.ends_at.replace(tzinfo=timezone.utc)
    if c.status == "closed" or utcnow() > ends + timedelta(minutes=5):
        raise HTTPException(409, "This challenge has ended")
    right, results = _score(p.state["questions"], body.answers)
    started = datetime.fromisoformat(p.state["started"])
    started = started if started.tzinfo else started.replace(tzinfo=timezone.utc)
    p.finished, p.score = True, right
    p.state = {**p.state, "results": results, "ms": int((utcnow() - started).total_seconds() * 1000)}
    ctx.db.commit()
    return {"finished": True, "score": right, "of": len(results), "results": results, "ms": p.state["ms"]}


def _standings(ctx: Ctx, cid: int, limit: int = 20) -> list[GamePlay]:
    plays = ctx.db.scalars(select(GamePlay).where(GamePlay.institution_id == ctx.tenant.id,
                                                  GamePlay.game == f"challenge:{cid}", GamePlay.finished.is_(True))).all()
    return sorted(plays, key=lambda p: (-p.score, p.state.get("ms", 10**9), p.id))[:limit]


@router.get("/quiz/challenges/{cid}/leaderboard")
def challenge_board(cid: int, ctx: Ctx = Depends(member)):
    c = _challenge(ctx, cid)
    names = {}
    rows = _standings(ctx, cid)
    if rows:
        names = {u.id: (u.name, u.profile.visibility if u.profile else "members")
                 for u in ctx.db.scalars(select(User).where(User.id.in_([p.user_id for p in rows])))}
    return {"challenge": challenge_out(c, utcnow()),
            "rows": [{"rank": i + 1, "name": names[p.user_id][0] if names[p.user_id][1] == "members" or p.user_id == ctx.user.id else "A member",
                      "score": p.score, "seconds": round(p.state.get("ms", 0) / 1000), "me": p.user_id == ctx.user.id,
                      "winner": p.user_id in (c.winner_ids or [])} for i, p in enumerate(rows)]}


class ChallengeIn(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    category: str
    starts_at: datetime
    ends_at: datetime


@router.post("/admin/quiz-challenges", status_code=201)
def create_challenge(body: ChallengeIn, ctx: Ctx = Depends(admin)):
    if body.category not in BANK:
        raise HTTPException(422, "Unknown category")
    if body.ends_at <= body.starts_at:
        raise HTTPException(422, "The end must be after the start")
    c = QuizChallenge(institution_id=ctx.tenant.id, **body.model_dump())
    ctx.db.add(c)
    ctx.db.flush()
    audit(ctx.db, ctx, ctx.user.id, "quiz_challenge.created", "quiz_challenge", c.id, title=c.title)
    ctx.db.commit()
    return challenge_out(c, utcnow())


@router.get("/admin/quiz-challenges")
def admin_challenges(ctx: Ctx = Depends(admin)):
    rows = ctx.db.scalars(select(QuizChallenge).where(QuizChallenge.institution_id == ctx.tenant.id)
                          .order_by(QuizChallenge.starts_at.desc()))
    now = utcnow()
    return [challenge_out(c, now) | {"players": len(_standings(ctx, c.id, 10**6))} for c in rows]


@router.post("/admin/quiz-challenges/{cid}/close")
def close_challenge(cid: int, ctx: Ctx = Depends(admin)):
    """Close a challenge and pay the winner: the best score, ties broken by the fastest time."""
    c = _challenge(ctx, cid)
    if c.status == "closed":
        raise HTTPException(409, "Already closed")
    top = _standings(ctx, cid, 1)
    c.status = "closed"
    c.winner_ids = [top[0].user_id] if top and top[0].score > 0 else []
    for uid in c.winner_ids:
        award(ctx.db, ctx.tenant.id, uid, "quiz_challenge_winner", f"challenge-win:{cid}", note=f"Won {c.title}")
        notify(ctx.db, uid, f"You won the Q Quiz challenge: {c.title}", "/community/achievements/")
    audit(ctx.db, ctx, ctx.user.id, "quiz_challenge.closed", "quiz_challenge", c.id, winners=c.winner_ids)
    ctx.db.commit()
    return challenge_out(c, utcnow()) | {"winner_ids": c.winner_ids}
