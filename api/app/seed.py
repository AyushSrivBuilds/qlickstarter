"""Create the institution, the first administrator and the launch campaign.

    python -m app.seed --admin-email you@example.com --admin-name "Your Name"

Prints a one-time password and an authenticator secret for the administrator. No sample members are created.
"""
import argparse
import secrets
from datetime import datetime, timezone

from sqlalchemy import select

from .db import Base, SessionLocal, engine
from .models import Campaign, Event, Institution, Membership, Profile, User, utcnow
from .security import hash_password, new_totp_secret


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tenant", default="iift")
    ap.add_argument("--tenant-name", default="IIFT alumni community")
    ap.add_argument("--admin-email", required=True)
    ap.add_argument("--admin-name", required=True)
    ap.add_argument("--create-tables", action="store_true", help="Development only; use Alembic otherwise")
    a = ap.parse_args()
    if a.create_tables:
        Base.metadata.create_all(engine)
    db = SessionLocal()
    t = db.scalar(select(Institution).where(Institution.slug == a.tenant))
    if not t:
        t = Institution(slug=a.tenant, name=a.tenant_name)
        db.add(t)
        db.flush()
    if db.scalar(select(User).where(User.email == a.admin_email.lower())):
        print("Administrator already exists; nothing changed.")
        return
    pw, totp = secrets.token_urlsafe(14), new_totp_secret()
    u = User(email=a.admin_email.lower(), name=a.admin_name, password_hash=hash_password(pw),
             email_verified_at=utcnow(), totp_secret=totp)
    db.add(u)
    db.flush()
    db.add(Profile(user_id=u.id))
    db.add(Membership(user_id=u.id, institution_id=t.id, status="approved", affiliation="Alumni",
                      roles=["institution_admin"], decided_at=utcnow()))
    if not db.scalar(select(Campaign).where(Campaign.institution_id == t.id, Campaign.slug == "diamond-jubilee")):
        c = Campaign(institution_id=t.id, slug="diamond-jubilee", title="Diamond Jubilee curtain raiser",
                     story="Welcome the Class of 2026 and co-create the alumni and industry ecosystem on the road to "
                           "the 60th Convocation.", cta="Sign up for updates", status="live")
        db.add(c)
        db.flush()
        db.add(Event(institution_id=t.id, campaign_id=c.id, title="Diamond Jubilee curtain raiser",
                     starts_at=datetime(2026, 12, 7, 5, 30, tzinfo=timezone.utc), format="In person",
                     location="New Delhi", kind="campaign", capacity=400))
    db.commit()
    print(f"Administrator {u.email}\n  temporary password: {pw}\n  authenticator secret: {totp}\n"
          "Add the secret to an authenticator app, sign in, then change the password.")


if __name__ == "__main__":
    main()
