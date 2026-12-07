"""First-run setup from environment variables, for hosts without a shell (such as Render's free plan).

Creates the institution, the launch campaign and, if BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD
are set and that user does not exist yet, the first administrator. The administrator's authenticator
secret is written once to the service log; add it to an authenticator app, then remove
BOOTSTRAP_ADMIN_PASSWORD from the environment and change the password.
"""
import logging
from datetime import datetime, timezone

from sqlalchemy import select

from .config import settings
from .db import SessionLocal
from .models import Campaign, Event, Institution, Membership, Profile, User, utcnow
from .rewards import ensure_catalog
from .security import hash_password, new_totp_secret

log = logging.getLogger("uvicorn.error")


def run():
    db = SessionLocal()
    try:
        t = db.scalar(select(Institution).where(Institution.slug == settings.default_tenant))
        if not t:
            t = Institution(slug=settings.default_tenant, name="IIFT alumni community")
            db.add(t)
            db.flush()
        if not t.tagline:  # first partner hub; words only, no partner logos or photos
            t.short_name, t.kind, t.featured = "IIFT", "university", True
            t.tagline = "The first QlickStarter community: IIFT alumni, students and industry partners."
            t.about = ("Alumni of the Indian Institute of Foreign Trade work across trade, logistics, finance and "
                       "policy in India and abroad. This hub connects them with students, founders and industry "
                       "to back ventures, mentor and hire. QlickStarter is independent and not an official IIFT service.")
            t.region = "India, with chapters in Canada, Singapore, Dubai, the UK and the USA"
            t.website = "https://www.iift.ac.in/"
        if not db.scalar(select(Campaign).where(Campaign.institution_id == t.id, Campaign.slug == "diamond-jubilee")):
            c = Campaign(institution_id=t.id, slug="diamond-jubilee", title="Diamond Jubilee curtain raiser",
                         story="Welcome the Class of 2026 and co-create the alumni and industry ecosystem on the road "
                               "to the 60th Convocation.", cta="Sign up for updates", status="live")
            db.add(c)
            db.flush()
            # Campaign events are added by admins once the institute confirms dates; nothing is pre-scheduled here.
        if not db.scalar(select(Campaign).where(Campaign.institution_id == t.id, Campaign.slug == "everyone-2027")):
            db.add(Campaign(institution_id=t.id, slug="everyone-2027", title="Everyone is an Enterprise 2027",
                            story="A year-long movement to help every member start, scale or sustain an enterprise: "
                                  "Q Bootcamp workshops, mentor calls, artisan clusters and partner offers, earned "
                                  "with Q Points for real contributions.",
                            audience="Members, founders, makers and CSR partners", cta="Take the pledge",
                            status="live", starts_at=datetime(2027, 1, 1, tzinfo=timezone.utc),
                            ends_at=datetime(2027, 12, 31, 18, 29, tzinfo=timezone.utc)))
        db.flush()
        ensure_catalog(db, t.id)
        email = settings.bootstrap_admin_email.strip().lower()
        if email and settings.bootstrap_admin_password and not db.scalar(select(User).where(User.email == email)):
            if len(settings.bootstrap_admin_password) < 12:
                log.error("BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters; administrator not created")
            else:
                secret = new_totp_secret()
                u = User(email=email, name=settings.bootstrap_admin_name, email_verified_at=utcnow(),
                         password_hash=hash_password(settings.bootstrap_admin_password), totp_secret=secret)
                db.add(u)
                db.flush()
                db.add(Profile(user_id=u.id))
                db.add(Membership(user_id=u.id, institution_id=t.id, status="approved", affiliation="Alumni",
                                  roles=["institution_admin"], decided_at=utcnow()))
                log.warning("Administrator %s created. Authenticator secret (shown once): %s", email, secret)
        db.commit()
    finally:
        db.close()
