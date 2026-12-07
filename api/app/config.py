import os
from dataclasses import dataclass


def _db_url(u: str) -> str:
    # Hosting providers hand out postgres:// or postgresql:// URLs; SQLAlchemy needs the psycopg driver named.
    for prefix in ("postgres://", "postgresql://"):
        if u.startswith(prefix):
            return "postgresql+psycopg://" + u[len(prefix):]
    return u


@dataclass(frozen=True)
class Settings:
    database_url: str = _db_url(os.getenv("DATABASE_URL", "sqlite:///./qlickstarter.db"))
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-only-change-me")
    jwt_ttl_minutes: int = int(os.getenv("JWT_TTL_MINUTES", "120"))
    # Render sets RENDER_EXTERNAL_URL automatically; PUBLIC_BASE_URL overrides it (e.g. a custom domain).
    public_base_url: str = os.getenv("PUBLIC_BASE_URL") or os.getenv("RENDER_EXTERNAL_URL") or "http://localhost:3000"
    api_prefix: str = os.getenv("API_PREFIX", "/api")
    web_dir: str = os.getenv("WEB_DIR", "")  # built website to serve from the same origin (single free service)
    default_tenant: str = os.getenv("DEFAULT_TENANT", "iift")
    # Comma separated list of origins allowed to call the API from a browser.
    cors_origins: tuple[str, ...] = tuple(
        o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()
    )
    env: str = os.getenv("APP_ENV", "development")
    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_user: str = os.getenv("SMTP_USER", "")
    smtp_password: str = os.getenv("SMTP_PASSWORD", "")
    mail_from_email: str = os.getenv("MAIL_FROM_EMAIL", "no-reply@example.com")
    mail_from_name: str = os.getenv("MAIL_FROM_NAME", "QlickStarter")
    brevo_api_key: str = os.getenv("BREVO_API_KEY", "")
    bootstrap_admin_email: str = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "")
    bootstrap_admin_name: str = os.getenv("BOOTSTRAP_ADMIN_NAME", "Administrator")
    bootstrap_admin_password: str = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")
    # Shared secret for scheduled jobs (the weekly digest is triggered by a GitHub Actions schedule).
    job_token: str = os.getenv("JOB_TOKEN", "")
    # Brevo's free plan sends 300 emails a day; keep digests under that and finish the rest the next day.
    digest_daily_cap: int = int(os.getenv("DIGEST_DAILY_CAP", "250"))
    # Administrators sign in with an authenticator code unless this is set to false. Turning it off is meant
    # for short periods only (for example while setting up): the admin area then shows a warning banner.
    admin_2fa_required: bool = os.getenv("ADMIN_2FA_REQUIRED", "true").strip().lower() not in ("false", "0", "no", "off")
    # "Trust this device" lets an administrator skip the code on one browser for this many days.
    trusted_device_days: int = int(os.getenv("TRUSTED_DEVICE_DAYS", "30"))


settings = Settings()

if settings.env == "production" and settings.jwt_secret == "dev-only-change-me":
    raise RuntimeError("Set JWT_SECRET in production")
