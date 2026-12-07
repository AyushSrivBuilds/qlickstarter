import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import bootstrap, mailer
from .config import settings
from .routers import admin, auth, campus, engagement, members, network, opportunities, quiz, rewards

app = FastAPI(title="QlickStarter API", version="0.1.0", docs_url=f"{settings.api_prefix}/docs",
              openapi_url=f"{settings.api_prefix}/openapi.json",
              description="Alumni, industry and innovation hub. Every route is tenant-scoped by the X-Tenant header.")
app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_credentials=False,
                   allow_methods=["*"], allow_headers=["Authorization", "Content-Type", "X-Tenant"])

CSP = ("default-src 'self'; connect-src 'self'; img-src 'self' data:; "
       "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; "
       "script-src 'self' 'unsafe-inline'; frame-ancestors 'none'")


@app.middleware("http")
async def security_headers(request, call_next):
    resp = await call_next(request)
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    resp.headers.setdefault("X-Frame-Options", "DENY")
    if request.url.path.startswith(settings.api_prefix or "/__none__"):
        resp.headers.setdefault("Cache-Control", "no-store")
    else:
        resp.headers.setdefault("Content-Security-Policy", CSP)
    if request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https":
        resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
    return resp


for r in (auth, members, opportunities, engagement, network, admin, rewards, campus, quiz):
    app.include_router(r.router, prefix=settings.api_prefix)


@app.get(f"{settings.api_prefix}/health")
def health():
    return {"ok": True}


@app.on_event("startup")
def _startup():
    if not settings.admin_2fa_required:
        logging.getLogger("qlickstarter").warning(
            "ADMIN_2FA_REQUIRED is false: administrators can sign in with a password alone. Turn it back on soon.")
    bootstrap.run()
    mailer.start()


# Serve the exported website from the same origin, so one free web service runs everything.
if settings.web_dir and os.path.isdir(settings.web_dir):
    not_found = os.path.join(settings.web_dir, "404.html")

    @app.exception_handler(404)
    async def _spa_404(request, exc):
        if request.url.path.startswith(settings.api_prefix):
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": getattr(exc, "detail", "Not found")}, status_code=404)
        return FileResponse(not_found, status_code=404)

    app.mount("/", StaticFiles(directory=settings.web_dir, html=True), name="web")
