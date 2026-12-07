"""Delivers the outbox. Brevo's HTTP API is used when BREVO_API_KEY is set (works on free hosting, where
SMTP ports are often blocked); otherwise SMTP when SMTP_HOST is set; otherwise mail stays in the outbox.

Runs as a background thread inside the API process, which is enough for one instance. With several
instances, move this loop to a Celery/RQ worker as the PRD describes.
"""
import json
import logging
import smtplib
import threading
import time
import urllib.request
from email.message import EmailMessage

from sqlalchemy import select

from .config import settings
from .db import SessionLocal
from .models import OutboundEmail, utcnow

log = logging.getLogger("mailer")


def _send_brevo(m: OutboundEmail):
    body = json.dumps({"sender": {"name": settings.mail_from_name, "email": settings.mail_from_email},
                       "to": [{"email": m.to}], "subject": m.subject, "textContent": m.body}).encode()
    req = urllib.request.Request("https://api.brevo.com/v3/smtp/email", data=body, method="POST",
                                 headers={"api-key": settings.brevo_api_key, "content-type": "application/json",
                                          "accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        if r.status >= 300:
            raise RuntimeError(f"Brevo answered {r.status}")


def _send_smtp(rows):
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as s:
        s.starttls()
        if settings.smtp_user:
            s.login(settings.smtp_user, settings.smtp_password)
        for m in rows:
            msg = EmailMessage()
            msg["From"] = f"{settings.mail_from_name} <{settings.mail_from_email}>"
            msg["To"], msg["Subject"] = m.to, m.subject
            msg.set_content(m.body)
            s.send_message(msg)
            m.sent_at = utcnow()


def configured() -> bool:
    return bool(settings.brevo_api_key or settings.smtp_host)


def flush_once(batch: int = 20) -> int:
    if not configured():
        return 0
    db = SessionLocal()
    try:
        rows = db.scalars(select(OutboundEmail).where(OutboundEmail.sent_at.is_(None))
                          .order_by(OutboundEmail.id).limit(batch)).all()
        if settings.brevo_api_key:
            for m in rows:
                _send_brevo(m)
                m.sent_at = utcnow()
                db.commit()
        elif rows:
            _send_smtp(rows)
        db.commit()
        return len(rows)
    except Exception:  # keep the loop alive; unsent mail is retried next round
        log.exception("Email delivery failed")
        db.commit()
        return 0
    finally:
        db.close()


def start(interval: int = 10):
    if not configured():
        log.warning("No email provider configured: emails stay in the outbox and are not delivered")
        return

    def loop():
        while True:
            flush_once()
            time.sleep(interval)

    threading.Thread(target=loop, name="mailer", daemon=True).start()
