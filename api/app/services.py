"""Small cross-cutting helpers: audit trail, notifications, email outbox, AI-lite enrichment, matching."""
import re

from sqlalchemy.orm import Session

from .models import AuditEvent, Notification, OutboundEmail


def audit(db: Session, ctx_or_tenant_id, actor_id: int | None, action: str, entity: str, entity_id: int | None = None, **detail):
    tid = getattr(getattr(ctx_or_tenant_id, "tenant", None), "id", ctx_or_tenant_id)
    db.add(AuditEvent(institution_id=tid, actor_id=actor_id, action=action, entity=entity, entity_id=entity_id, detail=detail))


def notify(db: Session, user_id: int, text: str, link: str = ""):
    db.add(Notification(user_id=user_id, text=text, link=link))


def send_email(db: Session, to: str, subject: str, body: str):
    db.add(OutboundEmail(to=to, subject=subject, body=body))


# ---- enrichment (FR-14). Deterministic first; an LLM provider can replace suggest() later. ----
_DICT = {
    "ai": "AI", "machine learning": "AI", "data": "Data analytics", "export": "Trade", "tariff": "Trade",
    "trade": "Trade", "customs": "Customs", "carbon": "Sustainability", "emission": "Sustainability",
    "sustainab": "Sustainability", "port": "Logistics", "shipping": "Logistics", "freight": "Logistics",
    "logistic": "Logistics", "payment": "Fintech", "invoice": "Fintech", "fintech": "Fintech", "msme": "MSME",
    "small business": "MSME", "student": "Students", "food": "Food & agri", "agri": "Food & agri",
    "learning": "Learning", "education": "Learning",
}


def suggest(text: str) -> dict:
    t = text.lower()
    tags = []
    for k, v in _DICT.items():
        if re.search(r"\b" + re.escape(k), t) and v not in tags:
            tags.append(v)
    first = re.split(r"(?<=[.!?])\s", text.strip(), maxsplit=1)[0] if text.strip() else ""
    summary = first if len(first) <= 160 else first[:157] + "..."
    return {"tags": tags[:6], "summary": summary, "label": "Suggested automatically. Review before saving."}


# ---- matching (FR-15): weighted overlap with reasons ----

def match_reasons(member_terms: list[str], opp) -> list[str]:
    bag = " ".join([*(opp.tags or []), opp.industry or "", *[n.label for n in opp.needs]]).lower()
    seen, out = set(), []
    for term in member_terms:
        k = term.strip().lower()
        if k and k not in seen and re.search(r"\b" + re.escape(k), bag):
            seen.add(k)
            out.append(term.strip())
    return out


STOP = set("a an the in at of for to and or with who are is find me my working work that seeking looking people".split())
SYN = {"cofounder": "co-founder", "tech": "technology", "uae": "dubai", "mentors": "mentor", "ventures": "startup",
       "venture": "startup", "startups": "startup", "jobs": "job"}


def tokens(q: str) -> list[str]:
    words = re.sub(r"[^a-z0-9\- ]", " ", (q or "").lower()).split()
    return [SYN.get(w, w) for w in words if w not in STOP]


def score(tok: list[str], strong: str, text: str) -> tuple[int, list[str]]:
    s, hits = 0, []
    strong, text = strong.lower(), text.lower()
    for w in tok:
        if w in strong:
            s += 2
            hits.append(w)
        elif w in text:
            s += 1
            hits.append(w)
    return s, hits
