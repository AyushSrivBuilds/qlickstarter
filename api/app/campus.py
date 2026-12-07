"""AI Campus: the learning catalogue on top of Q Bootcamp delivery.

A Program is a catalogue entry (what is taught). A scheduled batch is an Event with program_id, so registration,
capacity, the waiting list, reminders and attendance reuse the event and Q Bootcamp machinery; there is no second
learning backend. Nothing here invents trainers, dates or prices: the launch catalogue opens as "Register your
interest" until an admin schedules a batch, names a trainer and approves a fee.
"""
import secrets

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Certificate, Event, Program, utcnow
from .services import notify

PILLARS = {
    "literacy": "AI Literacy",
    "business": "AI for Business",
    "agents": "AI Agent Building",
    "entrepreneurship": "AI Entrepreneurship",
}

# Paid checkout stays off until a payment provider (for example Razorpay) is integrated with signed webhooks and
# the fees are approved. Paid programmes then show "Register your interest" instead of a checkout.
PAID_CHECKOUT = False

AGENT_AGENDA = [
    "Agents and chatbots: what is actually different",
    "Choosing a business problem that suits an agent",
    "Tools, knowledge and memory",
    "Build a no-code or low-code agent",
    "Connect approved tools using sample data",
    "Evaluate outputs, secure access and require approval for consequential actions",
    "Demo your agent to the group",
]

# The launch catalogue (Implementation Brief 6.3). Titles, audiences, durations and outcomes describe what each
# programme is designed to teach; batches, trainers and fees are added by admins when they are confirmed.
CATALOGUE = [
    dict(slug="ai-literacy-for-everyone", title="AI Literacy for Everyone", pillar="literacy", audience="Everyone",
         roles=["everyone", "students", "professionals", "leaders"], level="beginner", duration="2 hours",
         summary="Understand what AI is, what it isn't, and how to use it safely at work and at home.",
         outcomes=["Explain AI, machine learning and generative AI in plain language",
                   "Recognise hallucinations, bias and privacy risks", "Use AI assistants safely for everyday tasks"],
         prerequisites="None. No coding background required.", points_reason="ai_literacy_attended", featured=True),
    dict(slug="generative-ai-fundamentals", title="Generative AI Fundamentals", pillar="literacy",
         audience="Students and professionals", roles=["students", "professionals"], level="beginner",
         duration="3 hours", summary="How large language models work, and practical prompting that gets reliable results.",
         outcomes=["Understand how LLMs generate text", "Write structured prompts with context and examples",
                   "Check and improve AI output"], prerequisites="None.", points_reason="ai_literacy_attended"),
    dict(slug="prompt-engineering-masterclass", title="Prompt Engineering Masterclass", pillar="literacy",
         audience="Professionals", roles=["professionals"], level="intermediate", duration="3 hours",
         summary="Build reusable prompt workflows for research, writing and analysis.",
         outcomes=["Design prompt templates your team can reuse", "Chain prompts into a simple workflow",
                   "Evaluate prompts against test cases"], prerequisites="Regular use of an AI assistant."),
    dict(slug="ai-for-cxos", title="AI for Business Leaders", pillar="business", audience="CXOs and senior leaders",
         roles=["leaders"], level="beginner", duration="3 hours",
         summary="Prioritise AI opportunities and risks, and set your organisation's first moves.",
         outcomes=["Map AI use cases against value and feasibility", "Understand governance, risk and ROI questions",
                   "Leave with a 90-day AI action plan"], prerequisites="None.", featured=True),
    dict(slug="build-your-first-ai-agent", title="Build Your First AI Agent", pillar="agents", kind="workshop",
         audience="Beginners", roles=["everyone", "professionals", "students", "entrepreneurs"], level="beginner",
         duration="4 hours", format="Live online",
         summary="Turn an everyday business problem into a working AI agent, even if you have never written code.",
         description="A hands-on live workshop. You choose a real problem from your work, then design, build and test "
                     "a simple agent using a no-code or low-code builder, sandbox accounts and synthetic data. You "
                     "leave with a working prototype and a clear idea of what it would take to use it safely in "
                     "production. Tools are chosen by the trainer for each batch.",
         outcomes=["Explain how agents differ from chatbots", "Build a simple working agent with tools and knowledge",
                   "Add human approval to consequential actions", "Demo a prototype you can keep improving"],
         agenda=AGENT_AGENDA, prerequisites="None. Bring a laptop and a problem from your work.",
         points_reason="agent_bootcamp_completed", featured=True,
         faqs=[{"q": "Do I need to code?", "a": "No. The workshop uses no-code or low-code tools."},
               {"q": "Will I have a production-ready agent?", "a": "You leave with a working prototype, not a production system. We cover what production would need."},
               {"q": "Is there a certificate?", "a": "Participants who attend receive a QlickStarter completion certificate with a unique verification code. It is not an accredited qualification."}]),
    dict(slug="ai-workflow-automation", title="AI Workflow Automation", pillar="agents", audience="Operations teams",
         roles=["professionals"], level="intermediate", duration="4 hours",
         summary="Automate a repetitive workflow end to end, with checks a human can trust.",
         outcomes=["Pick a workflow worth automating", "Connect steps with an automation tool and an AI model",
                   "Add logging and human review"], prerequisites="Comfort with spreadsheets and web apps.",
         points_reason="agent_bootcamp_completed"),
    dict(slug="build-your-personal-ai-assistant", title="Build Your Personal AI Assistant", pillar="agents",
         audience="Professionals", roles=["professionals"], level="beginner", duration="4 hours",
         summary="Create a personal assistant that knows your documents and helps with your recurring work.",
         outcomes=["Organise knowledge your assistant can use", "Give it clear instructions and limits",
                   "Keep personal and company data safe"], prerequisites="None.",
         points_reason="agent_bootcamp_completed"),
    dict(slug="ai-for-sales-and-marketing", title="AI for Sales and Marketing", pillar="business",
         audience="Commercial teams", roles=["professionals"], level="beginner", duration="4 hours",
         summary="Build research and content workflows for prospecting and campaigns.",
         outcomes=["Research accounts with AI and verify the findings", "Draft on-brand campaign content",
                   "Measure what AI actually saves"], prerequisites="None."),
    dict(slug="ai-for-international-trade", title="AI for International Trade", pillar="business",
         audience="Trade professionals", roles=["professionals", "leaders"], level="beginner", duration="4 hours",
         summary="Build market intelligence workflows for export and import decisions.",
         outcomes=["Summarise market and regulatory information with sources",
                   "Compare markets with a repeatable AI workflow", "Know where human checks are essential"],
         prerequisites="Working knowledge of trade documentation helps."),
    dict(slug="ai-for-finance-professionals", title="AI for Finance Professionals", pillar="business",
         audience="Finance teams", roles=["professionals"], level="intermediate", duration="4 hours",
         summary="Analyse sample financial documents with AI, and check the numbers it gives you.",
         outcomes=["Extract and reconcile figures from documents", "Spot and correct AI calculation errors",
                   "Keep confidential data out of public tools"], prerequisites="Finance or accounting background."),
    dict(slug="build-an-ai-powered-business", title="Build an AI-powered Business", pillar="entrepreneurship",
         kind="bootcamp", audience="Entrepreneurs", roles=["entrepreneurs", "students"], level="intermediate",
         duration="2 days", summary="Validate and prototype a business idea that uses AI at its core.",
         outcomes=["Find and test an AI-enabled opportunity", "Prototype the product with no-code tools",
                   "Pitch it, and showcase it in the Innovation Warehouse"], prerequisites="An idea, or curiosity."),
    dict(slug="agentic-ai-engineering", title="Agentic AI Engineering", pillar="agents", kind="bootcamp",
         audience="Developers", roles=["developers"], level="advanced", duration="3 days",
         summary="Build and evaluate a multi-step agent system with tools, retrieval and guardrails.",
         outcomes=["Design an agent architecture with tools and retrieval", "Write evaluations and test cases",
                   "Apply permissions, logging and human approval"], prerequisites="Python and API experience.",
         points_reason="agent_bootcamp_completed"),
    dict(slug="ai-innovation-hackathon", title="AI Innovation Hackathon", pillar="entrepreneurship", kind="hackathon",
         audience="Students and alumni", roles=["students", "entrepreneurs", "developers"], level="intermediate",
         duration="2 days", summary="Form a team, build a working AI solution and showcase it.",
         outcomes=["Work in a mixed team of students and alumni", "Ship a working demo in two days",
                   "Publish the project in the Innovation Warehouse"], prerequisites="None.",
         points_reason="hackathon", certificate=True),
]


def ensure_programs(db: Session, tenant_id: int) -> None:
    """Seed the launch catalogue once per hub. Admins edit it from then on."""
    if db.scalar(select(func.count()).select_from(Program).where(Program.institution_id == tenant_id)):
        return
    for i, p in enumerate(CATALOGUE):
        db.add(Program(institution_id=tenant_id, sort=i * 10, status="interest", fee_type="tbc", **p))
    db.commit()


def _aware(d):
    from datetime import timezone
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def upcoming_sessions(db: Session, program_id: int) -> list[Event]:
    now = utcnow()
    rows = db.scalars(select(Event).where(Event.program_id == program_id, Event.status.in_(("open", "closed")))
                      .order_by(Event.starts_at)).all()
    return [e for e in rows if _aware(e.starts_at) >= now]


def state(p: Program, sessions: list[Event], seats_left: dict[int, int | None]) -> dict:
    """The availability state members see: Registration Open, Sold Out, Coming Soon, Register Your Interest, Completed."""
    if p.status == "completed":
        return {"key": "completed", "label": "Completed"}
    paid_blocked = p.fee_type == "paid" and not PAID_CHECKOUT
    open_s = [s for s in sessions if s.status == "open"]
    if open_s and not paid_blocked:
        if all(seats_left.get(s.id) == 0 for s in open_s):
            return {"key": "full", "label": "Sold Out", "note": "Join the waiting list for the next seat."}
        return {"key": "open", "label": "Registration Open"}
    if sessions and not open_s:
        return {"key": "upcoming", "label": "Upcoming"}
    if p.status == "soon":
        return {"key": "soon", "label": "Coming Soon"}
    note = "Paid registration opens soon." if paid_blocked and open_s else None
    return {"key": "interest", "label": "Register Your Interest", **({"note": note} if note else {})}


def fee_label(p: Program) -> str:
    if p.fee_type == "free":
        return "Free"
    if p.fee_type == "paid" and p.price_inr:
        return f"₹{p.price_inr:,}"
    return "Fee to be announced"


def certificate_code() -> str:
    return "QS-" + "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(10))


def issue_certificate(db: Session, tenant_id: int, user_id: int, program: Program, event: Event) -> bool:
    """Issue one completion certificate per participant and batch. Returns True if a new one was issued."""
    if db.scalar(select(Certificate.id).where(Certificate.user_id == user_id, Certificate.event_id == event.id)):
        return False
    code = certificate_code()
    while db.scalar(select(Certificate.id).where(Certificate.code == code)):
        code = certificate_code()
    db.add(Certificate(institution_id=tenant_id, code=code, user_id=user_id, program_id=program.id, event_id=event.id))
    notify(db, user_id, f"Your completion certificate for {program.title} is ready. Showcase what you built?",
           "/me/learning/")
    return True
