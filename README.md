# QlickStarter

Alumni. Industry. Innovation. A multi-tenant alumni and industry hub for ideas, ventures, people and events, launching with the IIFT alumni community. QlickStarter is an independent platform and is not an official IIFT service.

## What is in this MVP (PRD v1.0, P0 scope)

| Requirement | Where |
|---|---|
| FR-01 registration, email verification, pending membership, admin approval, password recovery, duplicate-email safety | `api/app/routers/auth.py`, `admin.py` |
| FR-02 profiles, visibility, member directory, introductions through the platform | `api/app/routers/members.py` |
| FR-03/04 ideas, projects, startups, enterprise; draft → submitted → published / changes requested / rejected → archived; material edits go back to review | `api/app/routers/opportunities.py` |
| FR-05 expressions of interest on a resource need, duplicate prevention, accept / decline / clarify, contact exchange only after acceptance | `opportunities.py` |
| FR-06/07/08 campaigns with attribution, events with capacity and one registration per member, cancellations with notifications, CSV exports, consent-gated nominations | `engagement.py`, `admin.py` |
| FR-13/14/15 keyword search over authorised data, suggested tags that are never auto-saved, matches with reasons and dismissal | `engagement.py`, `opportunities.py`, `services.py` |
| Partner hubs: each institution is a hub with its own members, admins and page; one account can join several hubs; platform admins add hubs | `api/app/routers/network.py`, `web/app/hubs` |
| Mentor calls by topic: mentors set topics and monthly slots; members request 15/30/45-minute calls; contact shared only on acceptance; ratings | `network.py`, `web/app/mentors` |
| Per-field directory privacy (members / connections / only me); search never matches fields the viewer can't see | `members.py` |
| Weekly digest matched to interests, one per member per week, one-click unsubscribe, capped under Brevo's free daily limit | `network.py`, `.github/workflows/weekly-digest.yml` |
| Partner enquiries from institutions, listed for admins | `engagement.py`, `admin.py` |
| Rewards and Play: Q Points ledger kept only on the server, awarded once per verified action (membership approved, profile complete, idea published by a moderator, attendance marked by an admin, mentor call confirmed by the mentee, introduction accepted, campaign backed); admin adjustments are logged | `api/app/rewards.py`, `api/app/routers/rewards.py` |
| Daily games scored on the server: World Tour quiz (16 countries, one tour a day) and the artisan cluster wheel (16 GI craft clusters, one paid spin a day); hub leaderboard | `rewards.py`, `play_data.py`, `web/app/play` |
| Q Bootcamp (Start / Scale / Sustain risk check, official resources, workshop seats) and Q Cart (craft merch, partner vouchers, gifting to members); EVERYONE-2027 codes, refunds on cancellation, stock limits; merch and vouchers stay "partner pending" until an admin switches them live | `rewards.py`, `web/app/bootcamp`, `web/app/cart`, admin Rewards tab |
| Everyone is an Enterprise 2027 campaign page with its own look and a CSR partner strip (placeholders until agreements are signed) | `web/app/enterprise-2027`, `bootstrap.py` |
| FR-16 separate admin API and UI, admin TOTP two-factor, audit log; checks run in the API, not only in the UI | `admin.py`, `security.py` |

## Amendment 1 (navigation, Q Points rules, Q Quiz, AI Campus)

| Area | What changed | Where |
|---|---|---|
| Navigation | Six primary items (Discover, Community, Innovate, Opportunities, AI Campus, Events) with mega menus and a mobile drawer; header search, Q Points balance, Q Cart count, notifications and profile menu | `web/lib/nav.ts`, `web/components/Header.tsx` |
| Home | Eleven sections in the order the amendment sets, with the Join → Learn → Build → Showcase → Collaborate → Earn → Redeem → Return flywheel | `web/app/page.tsx` |
| Q Points | Defaults from the amendment, admin-editable rules with daily and lifetime limits, a 200-point daily cap on self-driven actions (IST days), history, referrals, reversals with audit, public rules page | `api/app/rewards.py`, `routers/rewards.py`, admin "Q Points rules" tab |
| Q Quiz | Nine categories with explanations, a daily quiz, featured quiz, history, leaderboards, derived achievements, time-bound challenges with the same questions for everyone; World Tour stays | `routers/quiz.py`, `quiz_data.py`, `web/app/community/quiz` |
| AI Campus | Built on Q Bootcamp: four pillars, 13 programmes (register interest until a batch is scheduled), batches are events linked to a programme (capacity, waitlist, attendance), trainers shown only when published, participant resources, verifiable certificates, corporate enquiries; paid checkout off until a payment provider is connected | `api/app/campus.py`, `routers/campus.py`, `web/app/ai-campus` |
| Innovate | Collaboration milestones (owner confirms once, both sides earn), open needs board, AI Campus projects publish to the Innovation Warehouse | `routers/opportunities.py`, `web/app/innovate` |
| Q Cart | Header cart with count, storefront page; partner items stay "Coming soon" until live | `web/lib/cart.ts`, `web/app/cart` |

Older URLs still work: `/learn` → `/ai-campus`, `/bootcamp` = `/ai-campus/bootcamp`, `/mentors` = `/community/mentors`, `/hubs` = `/community/groups`, `/innovate/new` = `/innovate/submit`, `/jubilee` = `/campaigns/diamond-jubilee`, `/discover?q=` → `/search`.

Not built yet: paid checkout (needs a payment provider and approved prices), semantic search with pgvector, LLM enrichment.

## Stack

- `api/`: Python 3.13, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL (SQLite for tests), Argon2 passwords, JWT sessions, TOTP for admins.
- `web/`: Next.js 15 (App Router, TypeScript), exported as static files and served by the API. Styling is plain CSS in QlickStarter's own palette (navy #0B1F3A, royal blue #1F4FD1, white, gold #C9A24A as a rare accent; Manrope). The Diamond Jubilee campaign has its own midnight-and-gold look. The PRD suggests Tailwind and shadcn/ui; switching is a styling change only.
- Email is written to an outbox table and delivered by a background sender through Brevo's HTTP API or SMTP.

## Deploy for free (Render + Neon + Brevo)

One free Render web service runs the API and serves the website from the same address. Free services sleep after 15 minutes without visitors and take about a minute to wake.

1. **Database (Neon, free):** create a project in region AWS Asia Pacific (Singapore) and copy the connection string (`postgresql://...?sslmode=require`).
2. **Email (Brevo, free 300/day):** verify a sender address (Senders & IP), then create an API key (SMTP & API > API keys).
3. **Hosting (Render, free):** New > Blueprint, pick this repository. Render reads `render.yaml` and asks for:
   `DATABASE_URL` (Neon string), `BREVO_API_KEY`, `MAIL_FROM_EMAIL` (the verified sender), `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (12+ characters).
4. When the deploy is live, open the service **Logs** and find `Authenticator secret (shown once)`. Add it to Google Authenticator or similar (manual entry, time based).
5. Sign in at `https://<your-service>.onrender.com/login` with the admin email, password and the 6-digit code; you land in `/admin`. Then delete `BOOTSTRAP_ADMIN_PASSWORD` in Render.
   Tick **Trust this device for 30 days** to skip the code on that browser. Setting up a new authenticator, changing the password or rotating `JWT_SECRET` ends every trusted device; **Stop trusting this device** on the admin page ends one.
   To switch admin codes off for a while (for example during setup), add `ADMIN_2FA_REQUIRED` = `false` in Render. Admins then sign in with a password alone, the admin page shows a red warning and the logs say so at startup. Delete the variable to turn codes back on.

6. **Weekly digest:** in Render, copy the generated `JOB_TOKEN` value. In GitHub, Settings > Secrets and variables > Actions, add `APP_URL` (your `https://...onrender.com` address) and `JOB_TOKEN`. The `weekly-digest` workflow then runs every morning at 08:00 IST; each member gets at most one digest a week. Run it by hand from the Actions tab to test.

Every push to `main` redeploys. Migrations run automatically at start.

## Run locally

```bash
docker compose up --build        # Postgres + the app on http://localhost:8000 (admin@example.com / change-me-please-123)
```

The admin's authenticator secret is printed in the app log on first start.

Without Docker (two dev servers):

```bash
cd api && python -m venv .venv && . .venv/bin/activate && pip install -r requirements-dev.txt
pytest -q                                   # acceptance tests
alembic upgrade head && python -m app.seed --admin-email you@example.com --admin-name "You"
CORS_ORIGINS=http://localhost:3000 uvicorn app.main:app --reload
cd ../web && npm install && NEXT_PUBLIC_API_URL=http://localhost:8000/api npm run dev
```

## Configuration

`DATABASE_URL`, `JWT_SECRET` (required in production), `APP_ENV=production`, `PUBLIC_BASE_URL` (defaults to Render's URL; set it for a custom domain), `BREVO_API_KEY` or `SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASSWORD`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME`, `BOOTSTRAP_ADMIN_*`, `API_PREFIX` (default `/api`), `WEB_DIR`, `CORS_ORIGINS`, `DEFAULT_TENANT`. Web build: `NEXT_PUBLIC_API_URL` (default `/api`), `NEXT_PUBLIC_TENANT`.

Every API request is scoped to an institution by the `X-Tenant` header.

## Before a public launch

- Free tiers: Render sleeps when idle and has 750 hours a month; Neon free has 0.5 GB. Move to paid plans before heavy traffic.
- Move the session token from `sessionStorage` to an httpOnly cookie behind a same-site gateway.
- Replace the in-process rate limiter with Redis when running more than one API instance.
- Terms of use and privacy notice, data retention and deletion process, backups and restore test.
- Confirm event dates, partner names and any use of the IIFT name with the institution.
