"""Domain model. Every institution-owned record carries institution_id (tenant isolation)."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Institution(Base):
    __tablename__ = "institutions"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    # Partner hub page. Hubs use QlickStarter's own design; partners supply words, not logos.
    short_name: Mapped[str] = mapped_column(String(60), default="")
    tagline: Mapped[str] = mapped_column(String(200), default="")
    about: Mapped[str] = mapped_column(Text, default="")
    kind: Mapped[str] = mapped_column(String(40), default="university")
    region: Mapped[str] = mapped_column(String(120), default="")
    website: Mapped[str] = mapped_column(String(200), default="")
    hub_status: Mapped[str] = mapped_column(String(20), default="live")  # live | coming-soon | hidden
    featured: Mapped[bool] = mapped_column(Boolean, default=False)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255))
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    totp_secret: Mapped[str | None] = mapped_column(String(64))
    is_platform_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    referral_code: Mapped[str | None] = mapped_column(String(16), unique=True)
    referred_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    profile: Mapped["Profile"] = relationship(back_populates="user", uselist=False)


class Membership(Base):
    """A user's membership of one institution. Status gates restricted content."""
    __tablename__ = "memberships"
    __table_args__ = (UniqueConstraint("user_id", "institution_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | approved | rejected
    affiliation: Mapped[str] = mapped_column(String(40))  # Alumni, Student, Faculty, Founder, Investor, Industry
    roles: Mapped[list] = mapped_column(JSON, default=list)  # mentor, founder, institution_admin ...
    batch: Mapped[str | None] = mapped_column(String(60))
    source: Mapped[str | None] = mapped_column(String(60))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    user: Mapped[User] = relationship()


class Profile(Base):
    __tablename__ = "profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    headline: Mapped[str] = mapped_column(String(140), default="")
    bio: Mapped[str] = mapped_column(Text, default="")
    organisation: Mapped[str] = mapped_column(String(120), default="")
    designation: Mapped[str] = mapped_column(String(120), default="")
    geography: Mapped[str] = mapped_column(String(120), default="")
    industry: Mapped[str] = mapped_column(String(80), default="")
    skills: Mapped[list] = mapped_column(JSON, default=list)
    interests: Mapped[list] = mapped_column(JSON, default=list)
    website: Mapped[str] = mapped_column(String(200), default="")
    visibility: Mapped[str] = mapped_column(String(20), default="members")  # members | connections | hidden
    open_to_mentoring: Mapped[bool] = mapped_column(Boolean, default=False)
    ai_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    # Per-field directory privacy: field -> "members" | "connections" | "private". Missing keys use defaults.
    field_visibility: Mapped[dict] = mapped_column(JSON, default=dict)
    mentor_topics: Mapped[list] = mapped_column(JSON, default=list)
    mentor_monthly_slots: Mapped[int] = mapped_column(Integer, default=2)
    digest_opt_in: Mapped[bool] = mapped_column(Boolean, default=True)
    user: Mapped[User] = relationship(back_populates="profile")


class Consent(Base):
    __tablename__ = "consents"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    kind: Mapped[str] = mapped_column(String(40))  # terms | directory | ai | marketing
    granted: Mapped[bool] = mapped_column(Boolean)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Opportunity(Base):
    """Ideas, projects, startups and enterprise initiatives share one model (FR-03)."""
    __tablename__ = "opportunities"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    type: Mapped[str] = mapped_column(String(20))  # idea | project | startup | enterprise
    title: Mapped[str] = mapped_column(String(140))
    description: Mapped[str] = mapped_column(Text)
    industry: Mapped[str] = mapped_column(String(80), default="")
    stage: Mapped[str] = mapped_column(String(40), default="concept")
    tags: Mapped[list] = mapped_column(JSON, default=list)
    problem: Mapped[str] = mapped_column(Text, default="")
    objectives: Mapped[str] = mapped_column(Text, default="")
    collaboration: Mapped[str] = mapped_column(String(120), default="")
    timeline: Mapped[str] = mapped_column(String(120), default="")
    website: Mapped[str] = mapped_column(String(200), default="")
    founders: Mapped[str] = mapped_column(String(200), default="")
    visibility: Mapped[str] = mapped_column(String(20), default="members")  # public | members
    status: Mapped[str] = mapped_column(String(20), default="draft")
    moderation_reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Set when a member showcases what they built in an AI Campus programme (learning-to-project loop).
    program_id: Mapped[int | None] = mapped_column(ForeignKey("programs.id"), index=True)
    needs: Mapped[list["ResourceNeed"]] = relationship(cascade="all, delete-orphan", order_by="ResourceNeed.id")
    owner: Mapped[User] = relationship()


class ResourceNeed(Base):
    __tablename__ = "resource_needs"
    id: Mapped[int] = mapped_column(primary_key=True)
    opportunity_id: Mapped[int] = mapped_column(ForeignKey("opportunities.id"), index=True)
    label: Mapped[str] = mapped_column(String(120))


class InterestRequest(Base):
    __tablename__ = "interest_requests"
    id: Mapped[int] = mapped_column(primary_key=True)
    opportunity_id: Mapped[int] = mapped_column(ForeignKey("opportunities.id"), index=True)
    need_id: Mapped[int | None] = mapped_column(ForeignKey("resource_needs.id"))
    requester_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending|clarify|accepted|declined|withdrawn
    response: Mapped[str | None] = mapped_column(Text)
    milestone_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # owner confirmed a milestone
    milestone_note: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    opportunity: Mapped[Opportunity] = relationship()
    requester: Mapped[User] = relationship()
    need: Mapped[ResourceNeed | None] = relationship()


class ModerationDecision(Base):
    __tablename__ = "moderation_decisions"
    id: Mapped[int] = mapped_column(primary_key=True)
    opportunity_id: Mapped[int] = mapped_column(ForeignKey("opportunities.id"), index=True)
    moderator_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    from_status: Mapped[str] = mapped_column(String(20))
    to_status: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str | None] = mapped_column(Text)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Dismissal(Base):
    __tablename__ = "dismissals"
    __table_args__ = (UniqueConstraint("user_id", "opportunity_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    opportunity_id: Mapped[int] = mapped_column(ForeignKey("opportunities.id"))


class Campaign(Base):
    __tablename__ = "campaigns"
    __table_args__ = (UniqueConstraint("institution_id", "slug"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    slug: Mapped[str] = mapped_column(String(60))
    title: Mapped[str] = mapped_column(String(140))
    story: Mapped[str] = mapped_column(Text, default="")
    audience: Mapped[str] = mapped_column(String(120), default="")
    cta: Mapped[str] = mapped_column(String(80), default="Sign up")
    status: Mapped[str] = mapped_column(String(20), default="draft")  # draft | live | closed
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updates: Mapped[list] = mapped_column(JSON, default=list)


class CampaignSignup(Base):
    __tablename__ = "campaign_signups"
    __table_args__ = (UniqueConstraint("campaign_id", "email"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    campaign_id: Mapped[int] = mapped_column(ForeignKey("campaigns.id"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    source: Mapped[str] = mapped_column(String(60), default="direct")
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Event(Base):
    __tablename__ = "events"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    campaign_id: Mapped[int | None] = mapped_column(ForeignKey("campaigns.id"))
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    kind: Mapped[str] = mapped_column(String(40), default="event")  # bootcamp | podcast | competition ...
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    format: Mapped[str] = mapped_column(String(80), default="virtual")
    location: Mapped[str] = mapped_column(String(160), default="")
    meeting_url: Mapped[str] = mapped_column(String(300), default="")  # external Zoom/Teams link
    capacity: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="open")  # draft | open | closed | cancelled
    # A scheduled batch of an AI Campus programme. Q Bootcamp sessions are events, so registration, capacity,
    # attendance and reminders are shared with every other event.
    program_id: Mapped[int | None] = mapped_column(ForeignKey("programs.id"), index=True)
    trainer_id: Mapped[int | None] = mapped_column(ForeignKey("trainers.id"))


class EventRegistration(Base):
    __tablename__ = "event_registrations"
    __table_args__ = (UniqueConstraint("event_id", "user_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="confirmed")  # confirmed | waitlisted | cancelled
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    user: Mapped[User] = relationship()


class Nomination(Base):
    __tablename__ = "nominations"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    kind: Mapped[str] = mapped_column(String(30))  # cxo_podcast | startup
    nominee_name: Mapped[str] = mapped_column(String(120))
    nominee_org: Mapped[str] = mapped_column(String(160))
    nominee_contact: Mapped[str] = mapped_column(String(254), default="")  # admin-only
    reason: Mapped[str] = mapped_column(Text)
    nominated_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    consent_status: Mapped[str] = mapped_column(String(20), default="awaiting")  # awaiting|confirmed|declined
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | approved | declined
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    text: Mapped[str] = mapped_column(Text)
    link: Mapped[str] = mapped_column(String(200), default="")
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int | None] = mapped_column(ForeignKey("institutions.id"), index=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(80))
    entity: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[int | None] = mapped_column(Integer)
    detail: Mapped[dict] = mapped_column(JSON, default=dict)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Token(Base):
    """Single-use tokens for email verification and password reset. Only the hash is stored."""
    __tablename__ = "tokens"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    purpose: Mapped[str] = mapped_column(String(20))  # verify | reset
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class OutboundEmail(Base):
    """Outbox. A worker (Celery + SES in production) delivers these; in development they are only stored."""
    __tablename__ = "outbound_emails"
    id: Mapped[int] = mapped_column(primary_key=True)
    to: Mapped[str] = mapped_column(String(254))
    subject: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PartnerEnquiry(Base):
    """An institution, chapter or company asking to run its own community on QlickStarter."""
    __tablename__ = "partner_enquiries"
    id: Mapped[int] = mapped_column(primary_key=True)
    org: Mapped[str] = mapped_column(String(160))
    kind: Mapped[str] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    message: Mapped[str] = mapped_column(String(1500), default="")
    status: Mapped[str] = mapped_column(String(20), default="new")
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class MentorRequest(Base):
    """A member asks a mentor for a short call on one topic. Contact details are shared only on acceptance."""
    __tablename__ = "mentor_requests"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    mentee_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    mentor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    topic: Mapped[str] = mapped_column(String(80))
    message: Mapped[str] = mapped_column(Text)
    duration_min: Mapped[int] = mapped_column(Integer, default=30)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending|accepted|declined|cancelled|completed
    response_note: Mapped[str] = mapped_column(Text, default="")
    meeting_link: Mapped[str] = mapped_column(String(300), default="")
    rating: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    mentee: Mapped[User] = relationship(foreign_keys=[mentee_id])
    mentor: Mapped[User] = relationship(foreign_keys=[mentor_id])


class DigestRun(Base):
    """One weekly digest per user per ISO week, so the job can run daily and stay idempotent."""
    __tablename__ = "digest_runs"
    __table_args__ = (UniqueConstraint("user_id", "week"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    week: Mapped[str] = mapped_column(String(10))  # e.g. 2026-W49
    items: Mapped[int] = mapped_column(Integer, default=0)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


# ---------------- Rewards and Play ----------------

class PointsEntry(Base):
    """Append-only points ledger. A member's balance is the sum of their entries in one hub.

    Points are only ever written by the server, from verified platform actions or server-scored games.
    `ref` makes every award idempotent: the same action can never pay twice.
    """
    __tablename__ = "points_ledger"
    __table_args__ = (UniqueConstraint("institution_id", "user_id", "ref"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    delta: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(String(40))  # profile_complete | idea_published | event_attended | ...
    ref: Mapped[str] = mapped_column(String(80))
    note: Mapped[str] = mapped_column(String(200), default="")
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Reward(Base):
    """Something members can redeem points for: a Q Bootcamp seat, Q Cart merch or a partner voucher."""
    __tablename__ = "rewards"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    slug: Mapped[str] = mapped_column(String(60))
    kind: Mapped[str] = mapped_column(String(20))  # bootcamp | merch | voucher
    title: Mapped[str] = mapped_column(String(140))
    description: Mapped[str] = mapped_column(Text, default="")
    stage: Mapped[str] = mapped_column(String(20), default="all")  # start | scale | sustain | all
    cost: Mapped[int] = mapped_column(Integer)
    stock: Mapped[int | None] = mapped_column(Integer)  # None = unlimited
    giftable: Mapped[bool] = mapped_column(Boolean, default=False)
    partner: Mapped[str] = mapped_column(String(120), default="")  # shown only once a partner has signed
    status: Mapped[str] = mapped_column(String(20), default="live")  # live | pending-partner | paused
    sort: Mapped[int] = mapped_column(Integer, default=100)


class Redemption(Base):
    __tablename__ = "redemptions"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    recipient_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)  # the buyer, or the gifted member
    reward_id: Mapped[int] = mapped_column(ForeignKey("rewards.id"))
    cost: Mapped[int] = mapped_column(Integer)
    code: Mapped[str] = mapped_column(String(40), unique=True)  # EVERYONE-2027-XXXX
    message: Mapped[str] = mapped_column(String(300), default="")
    status: Mapped[str] = mapped_column(String(20), default="issued")  # issued | fulfilled | cancelled
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    reward: Mapped[Reward] = relationship()
    user: Mapped[User] = relationship(foreign_keys=[user_id])
    recipient: Mapped[User] = relationship(foreign_keys=[recipient_id])


class GamePlay(Base):
    """One scored play per member, game and day. The server keeps the answers; the browser never sees them."""
    __tablename__ = "game_plays"
    __table_args__ = (UniqueConstraint("institution_id", "user_id", "game", "day"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    game: Mapped[str] = mapped_column(String(30))  # world-tour | artisan-wheel
    day: Mapped[str] = mapped_column(String(10))  # YYYY-MM-DD, India time
    state: Mapped[dict] = mapped_column(JSON, default=dict)
    score: Mapped[int] = mapped_column(Integer, default=0)
    finished: Mapped[bool] = mapped_column(Boolean, default=False)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


# ---------------- AI Campus (catalogue on top of Q Bootcamp delivery) ----------------

class Program(Base):
    """A catalogue entry: what a workshop or bootcamp teaches. Scheduled batches are Events with program_id."""
    __tablename__ = "programs"
    __table_args__ = (UniqueConstraint("institution_id", "slug"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    slug: Mapped[str] = mapped_column(String(80))
    title: Mapped[str] = mapped_column(String(160))
    pillar: Mapped[str] = mapped_column(String(30))  # literacy | business | agents | entrepreneurship
    kind: Mapped[str] = mapped_column(String(20), default="workshop")  # workshop | bootcamp | hackathon | course
    audience: Mapped[str] = mapped_column(String(160), default="")
    roles: Mapped[list] = mapped_column(JSON, default=list)  # everyone, leaders, professionals, students, developers, entrepreneurs
    level: Mapped[str] = mapped_column(String(20), default="beginner")
    duration: Mapped[str] = mapped_column(String(40), default="")
    format: Mapped[str] = mapped_column(String(40), default="Live online")
    summary: Mapped[str] = mapped_column(String(400), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    outcomes: Mapped[list] = mapped_column(JSON, default=list)
    agenda: Mapped[list] = mapped_column(JSON, default=list)
    prerequisites: Mapped[str] = mapped_column(String(400), default="")
    tools: Mapped[list] = mapped_column(JSON, default=list)
    faqs: Mapped[list] = mapped_column(JSON, default=list)  # [{q, a}]
    resources: Mapped[list] = mapped_column(JSON, default=list)  # [{title, url}] shown to registered participants
    fee_type: Mapped[str] = mapped_column(String(10), default="tbc")  # free | paid | tbc (not announced)
    price_inr: Mapped[int | None] = mapped_column(Integer)  # shown only once approved and fee_type is paid
    trainer_ids: Mapped[list] = mapped_column(JSON, default=list)
    certificate: Mapped[bool] = mapped_column(Boolean, default=True)  # completion certificate, not accreditation
    points_reason: Mapped[str] = mapped_column(String(40), default="workshop_attended")
    status: Mapped[str] = mapped_column(String(20), default="interest")  # draft | interest | soon | open | completed
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    sort: Mapped[int] = mapped_column(Integer, default=100)


class Trainer(Base):
    """A trainer profile. Created by admins only once a trainer has agreed to be listed."""
    __tablename__ = "trainers"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    headline: Mapped[str] = mapped_column(String(160), default="")
    bio: Mapped[str] = mapped_column(Text, default="")
    expertise: Mapped[list] = mapped_column(JSON, default=list)
    website: Mapped[str] = mapped_column(String(200), default="")
    published: Mapped[bool] = mapped_column(Boolean, default=False)


class NotifyRequest(Base):
    """'Notify me' and 'Register your interest' for things that aren't open yet: a programme, JobsAhead, internships."""
    __tablename__ = "notify_requests"
    __table_args__ = (UniqueConstraint("institution_id", "topic", "email"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    topic: Mapped[str] = mapped_column(String(80))  # program:<slug> | jobs | internships | ...
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    notified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class CorporateEnquiry(Base):
    __tablename__ = "corporate_enquiries"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    company: Mapped[str] = mapped_column(String(160))
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    role: Mapped[str] = mapped_column(String(120), default="")
    team_size: Mapped[str] = mapped_column(String(40), default="")
    goals: Mapped[str] = mapped_column(String(2000), default="")
    format: Mapped[str] = mapped_column(String(40), default="")
    status: Mapped[str] = mapped_column(String(20), default="new")  # new | contacted | closed
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Certificate(Base):
    """A completion certificate, issued when an admin marks attendance. Not an accredited qualification."""
    __tablename__ = "certificates"
    __table_args__ = (UniqueConstraint("user_id", "event_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    code: Mapped[str] = mapped_column(String(24), unique=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    program_id: Mapped[int] = mapped_column(ForeignKey("programs.id"))
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"))
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    user: Mapped[User] = relationship()
    program: Mapped[Program] = relationship()


# ---------------- Q Points rules and Q Quiz challenges ----------------

class RewardRule(Base):
    """Admin-configurable earning rule for one activity in one hub. Missing rows fall back to the defaults in code."""
    __tablename__ = "reward_rules"
    __table_args__ = (UniqueConstraint("institution_id", "reason"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    reason: Mapped[str] = mapped_column(String(40))
    points: Mapped[int] = mapped_column(Integer)
    daily_limit: Mapped[int | None] = mapped_column(Integer)  # awards per member per day (India time)
    lifetime_limit: Mapped[int | None] = mapped_column(Integer)  # awards per member, ever
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class QuizChallenge(Base):
    """A time-bound Q Quiz challenge. Everyone gets the same questions; the server times and scores each play."""
    __tablename__ = "quiz_challenges"
    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutions.id"), index=True)
    title: Mapped[str] = mapped_column(String(140))
    category: Mapped[str] = mapped_column(String(40))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), default="live")  # live | closed
    winner_ids: Mapped[list] = mapped_column(JSON, default=list)
