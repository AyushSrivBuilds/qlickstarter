"""Q Points: the server-side ledger, earning rules, reward catalogue and voucher codes.

Nothing about points is trusted from the browser. Points are written only here, from verified platform actions
(publication approved by a moderator, attendance marked by an admin, a mentee confirming a call) or from games the
server scores itself. Every award carries a ref so the same action can never pay twice.
"""
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import PointsEntry, Profile, Reward, RewardRule, User
from .services import notify

# reason -> (default points, what members see, where to do it). Admins can change points, limits and switch rules
# off per hub (RewardRule); these are the defaults from the QlickStarter reward policy (Amendment 1, section 5).
RULES: dict[str, tuple[int, str, str]] = {
    "profile_complete": (50, "Complete your profile", "/me"),
    "welcome": (100, "Get your alumni or member verification approved", "/join"),
    "quiz_complete": (10, "Complete a Q Quiz", "/community/quiz"),
    "quiz_challenge_winner": (50, "Win a Q Quiz challenge", "/community/quiz"),
    "ai_literacy_attended": (50, "Attend an AI literacy workshop", "/ai-campus/literacy"),
    "agent_bootcamp_completed": (100, "Complete an AI agent bootcamp", "/ai-campus/agents"),
    "workshop_attended": (50, "Attend an AI Campus workshop", "/ai-campus/workshops"),
    "idea_published": (100, "Get a project or venture approved for the showcase", "/innovate/submit"),
    "intro_accepted": (50, "Have a collaboration request accepted", "/innovate/collaborate"),
    "collab_milestone": (150, "Complete a collaboration milestone (confirmed by the owner)", "/innovate/collaborate"),
    "mentor_call": (100, "Complete a verified mentorship call (confirmed by the mentee)", "/community/mentors"),
    "mentee_call": (20, "Complete a mentor call", "/community/mentors"),
    "referral": (50, "Refer someone who becomes a verified member", "/me/#refer"),
    "hackathon": (100, "Take part in a hackathon", "/innovate/challenges"),
    "event_attended": (40, "Attend an event", "/events"),
    "campaign_signup": (20, "Back a campaign", "/campaigns"),
    "world_tour": (10, "World Tour quiz, per correct answer", "/play"),
    "artisan_wheel": (15, "Spin the artisan wheel", "/play/artisan"),
}
# Default limits: (awards per day, awards ever). None means no limit beyond the per-action ref.
LIMITS: dict[str, tuple[int | None, int | None]] = {
    "quiz_complete": (3, None), "world_tour": (1, None), "artisan_wheel": (1, None),
    "profile_complete": (None, 1), "welcome": (None, 1), "campaign_signup": (2, None), "referral": (5, 50),
}
QUIET = {"world_tour", "artisan_wheel", "quiz_complete"}  # game points are shown in the game, not as notifications
# Self-driven activities share a daily ceiling so games can never outweigh real contributions.
SELF_DRIVEN = {"world_tour", "artisan_wheel", "quiz_complete"}
DAILY_SELF_CAP = 200

IST = timezone(timedelta(hours=5, minutes=30))


def ist_day_start() -> datetime:
    now = datetime.now(IST)
    return now.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)


def rule(db: Session, tenant_id: int, reason: str) -> dict:
    """The effective rule for a hub: the admin's row if there is one, otherwise the default."""
    pts, label, link = RULES.get(reason, (0, reason, ""))
    daily, life = LIMITS.get(reason, (None, None))
    r = db.scalar(select(RewardRule).where(RewardRule.institution_id == tenant_id, RewardRule.reason == reason))
    if r:
        return {"reason": reason, "points": r.points, "daily_limit": r.daily_limit, "lifetime_limit": r.lifetime_limit,
                "active": r.active, "label": label, "link": link, "custom": True}
    return {"reason": reason, "points": pts, "daily_limit": daily, "lifetime_limit": life, "active": True,
            "label": label, "link": link, "custom": False}


def all_rules(db: Session, tenant_id: int) -> list[dict]:
    return [rule(db, tenant_id, k) | {"default_points": RULES[k][0]} for k in RULES]


def _count(db: Session, tenant_id: int, user_id: int, reasons: set[str], since: datetime | None = None,
           total: bool = False) -> int:
    col = func.coalesce(func.sum(PointsEntry.delta), 0) if total else func.count(PointsEntry.id)
    q = select(col).where(PointsEntry.institution_id == tenant_id, PointsEntry.user_id == user_id,
                          PointsEntry.reason.in_(reasons), PointsEntry.delta > 0)
    if since:
        q = q.where(PointsEntry.at >= since)
    return db.scalar(q) or 0


PROFILE_FIELDS = ("headline", "organisation", "geography", "industry", "bio")


def balance(db: Session, tenant_id: int, user_id: int) -> int:
    return db.scalar(select(func.coalesce(func.sum(PointsEntry.delta), 0))
                     .where(PointsEntry.institution_id == tenant_id, PointsEntry.user_id == user_id)) or 0


def award(db: Session, tenant_id: int, user_id: int, reason: str, ref: str, points: int | None = None,
          note: str = "", units: int = 1) -> int:
    """Credit points once per (hub, member, ref), within the rule's limits. Returns the points credited (0 if none).

    `units` multiplies the rule's points (for example correct answers); `points` overrides the rule entirely.
    """
    r = rule(db, tenant_id, reason)
    if not r["active"]:
        return 0
    pts = r["points"] * units if points is None else points
    if pts <= 0:
        return 0
    exists = db.scalar(select(PointsEntry.id).where(PointsEntry.institution_id == tenant_id,
                                                    PointsEntry.user_id == user_id, PointsEntry.ref == ref))
    if exists:
        return 0
    db.flush()
    if r["daily_limit"] is not None and _count(db, tenant_id, user_id, {reason}, ist_day_start()) >= r["daily_limit"]:
        return 0
    if r["lifetime_limit"] is not None and _count(db, tenant_id, user_id, {reason}) >= r["lifetime_limit"]:
        return 0
    if reason in SELF_DRIVEN:
        left = DAILY_SELF_CAP - _count(db, tenant_id, user_id, SELF_DRIVEN, ist_day_start(), total=True)
        pts = min(pts, max(0, left))
        if pts <= 0:
            return 0
    db.add(PointsEntry(institution_id=tenant_id, user_id=user_id, delta=pts, reason=reason, ref=ref,
                       note=(note or RULES[reason][1])[:200]))
    if reason not in QUIET:
        notify(db, user_id, f"+{pts} Q Points: {note or RULES[reason][1]}", "/me/#wallet")
    db.flush()
    return pts


def profile_complete(p: Profile) -> bool:
    return all((getattr(p, f) or "").strip() for f in PROFILE_FIELDS) and len(p.skills or []) >= 2


def maybe_award_profile(db: Session, tenant_id: int, user: User) -> int:
    if user.profile and profile_complete(user.profile):
        return award(db, tenant_id, user.id, "profile_complete", "profile")
    return 0


CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I


def voucher_code(prefix: str = "EVERYONE-2027") -> str:
    return f"{prefix}-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))


# The launch catalogue. Platform-run perks are live; merch and partner vouchers stay "pending-partner"
# until an admin confirms a real supplier or partner and switches them live.
DEFAULT_REWARDS = [
    dict(slug="start-workshop", kind="bootcamp", stage="start", cost=150, status="live",
         title="Q Bootcamp Start workshop seat",
         description="A reserved seat at the next Start-stage workshop: validating the problem, company set-up and first customers."),
    dict(slug="scale-pitch-review", kind="bootcamp", stage="scale", cost=300, status="live", stock=20,
         title="Pitch deck review with a mentor",
         description="A 30-minute review of your deck by a volunteer mentor, arranged by the hub team within three weeks."),
    dict(slug="sustain-clinic", kind="bootcamp", stage="sustain", cost=250, status="live",
         title="Q Bootcamp Sustain clinic seat",
         description="A seat at the Sustain clinic on compliance, governance and ESG reporting for growing companies."),
    dict(slug="digest-feature", kind="perk", stage="all", cost=300, status="live", stock=8,
         title="Feature your venture in the weekly digest",
         description="Your published venture leads one weekly digest, sent to members who match its tags."),
    dict(slug="kutch-tote", kind="merch", stage="all", cost=600, status="pending-partner", giftable=True,
         title="Kutch embroidered tote", description="Mirror-work tote from a Kutch artisan cluster, with the QlickStarter mark."),
    dict(slug="channapatna-set", kind="merch", stage="all", cost=500, status="pending-partner", giftable=True,
         title="Channapatna desk toy set", description="Lacquered wooden desk toys from Channapatna, Karnataka."),
    dict(slug="blockprint-notebook", kind="merch", stage="all", cost=350, status="pending-partner", giftable=True,
         title="Block-print notebook", description="Hand block-printed cover, recycled paper, QlickStarter mark."),
    dict(slug="q-tee", kind="merch", stage="all", cost=400, status="pending-partner", giftable=True,
         title="QlickStarter tee", description="Organic cotton tee in navy with the Q ring."),
    dict(slug="course-voucher", kind="voucher", stage="all", cost=800, status="pending-partner",
         title="Partner course voucher", description="A course from a learning partner. Opens when the partnership is signed."),
    dict(slug="cowork-pass", kind="voucher", stage="start", cost=500, status="pending-partner",
         title="Co-working day passes", description="Day passes at a partner co-working space. Opens when the partnership is signed."),
]


def ensure_catalog(db: Session, tenant_id: int) -> None:
    """Seed the launch catalogue the first time a hub's rewards are read. Admins edit it from there."""
    if db.scalar(select(func.count()).select_from(Reward).where(Reward.institution_id == tenant_id)):
        return
    for i, r in enumerate(DEFAULT_REWARDS):
        db.add(Reward(institution_id=tenant_id, sort=i * 10, **r))
    db.commit()
