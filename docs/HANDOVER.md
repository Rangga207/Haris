# CampusFix — Operational Handover & Environment Inventory

This document provides the operational handover reference for engineering, QA, and campus IT operations teams taking over **CampusFix**.

---

## 1. Environment Variables & Secret Inventory

> **Security Policy**: Never commit `.env` files or real credentials into Git. All secrets must be injected via environment configuration or your deployment platform's secret manager.

| Variable Name | Purpose | Required / Optional | Example Format | Where Set | Owner | Rotation Procedure |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string used by Prisma ORM | **Required** | `postgresql://<user>:<password>@<host>:5432/campusfix?schema=public` | Local `.env`, Docker Compose, GitHub Actions (ephemeral), Production Secret Store | DevOps / DBA | Create new DB role password in PostgreSQL, update secret in host/Docker env, rolling-restart app containers, verify `/api/health` returns `database: "connected"`. |
| `JWT_SECRET` | Symmetric HS256 signing key for `campusfix_session` JWT cookies (min 16 chars; 32+ recommended) | **Required** | `<random-64-hex-character-string>` | Local `.env`, Docker Compose, GitHub Actions, Production Secret Store | Security / Tech Lead | Generate `openssl rand -hex 32`, update secret in production env, restart app (existing user sessions invalidate cleanly and prompt re-login). |
| `APP_VERSION` | Version string exposed by `GET /api/health` | Optional (default `"1.0.0"`) | `1.0.0` | `.env`, Dockerfile, CI, Production | Release Manager | Update during release tagging (`package.json` + env). |
| `EMERGENCY_PHONE` | Server-side life-safety emergency hotline value | Optional (default provided) | `+62 21 555-0911 / Extension 911` | `.env`, Docker Compose, Production | Facilities Unit | Update via env config and restart app when hotline changes. |
| `NEXT_PUBLIC_EMERGENCY_PHONE` | Client-rendered emergency notice on Login & New Request pages | Optional (default provided) | `+62 21 555-0911 / Extension 911` | `.env`, Build-time Docker/CI, Production | Facilities Unit | Update in build env and rebuild Next.js bundle (`npm run build`). |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account cloud identifier for photo attachments | Optional (falls back to `/public/uploads`) | `campusfix-media` | `.env`, Production Secret Store | DevOps | Update if migrating media storage accounts; verify upload path. |
| `CLOUDINARY_API_KEY` | Cloudinary API key for server-side upload stream | Optional | `<numeric-api-key>` | `.env`, Production Secret Store | DevOps | Generate new API key in Cloudinary console, update env, revoke old key. |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret for signing uploads | Optional | `<alphanumeric-secret>` | `.env`, Production Secret Store | DevOps | Rotate in Cloudinary Security Settings -> update env -> restart app -> revoke old secret. |
| `CRON_SECRET` | Bearer / `x-cron-secret` token authorizing `/api/cron/auto-close` without an Admin session | Optional (required for external cron) | `<random-32-byte-hex>` | Production Secret Store, Scheduler/Cron Job | DevOps / SRE | Generate new random secret, update both the scheduler job header and app env simultaneously. |
| `SMTP_HOST` | Outbound SMTP hostname (`lib/email.ts`); if unset, email alerts log `"email disabled"` | Optional | `smtp.university.edu` | `.env`, Production Env | Campus IT / DevOps | Update DNS/relay host and restart app. |
| `SMTP_PORT` | SMTP port (`465` uses TLS `secure: true`, `587` uses STARTTLS) | Optional (default `"587"`) | `587` | `.env`, Production Env | Campus IT / DevOps | Update alongside `SMTP_HOST`. |
| `SMTP_USER` | SMTP authentication username | Optional | `noreply@campusfix.edu` | `.env`, Production Secret Store | Campus IT | Update credential in mail provider and env. |
| `SMTP_PASS` | SMTP authentication password / app password | Optional | `<smtp-app-password>` | `.env`, Production Secret Store | Campus IT | Revoke old SMTP app password, issue replacement, update env, restart app. |
| `EMAIL_FROM` | Sender display name and address for reporter status emails | Optional | `CampusFix <no-reply@campusfix.edu>` | `.env`, Production Env | Facilities Unit | Update sender identity verified in SMTP relay. |
| `APP_BASE_URL` | External origin URL used to build `/requests/[id]` links in status emails | Optional (default `http://localhost:3000`) | `https://campusfix.university.edu` | `.env`, Production Env | DevOps | Update when domain or TLS URL changes. |
| `COOKIE_SECURE` | Optional explicit override (`"true"`/`"false"`) for `campusfix_session` cookie `Secure` flag (auto-detects HTTPS via `x-forwarded-proto`/`origin` when unset) | Optional | `true` (behind TLS) | Production Env | DevOps | Set `true` in HTTPS production if proxy does not forward `x-forwarded-proto`. |

---

## 2. Production Security Warning: Demo Seed Accounts

> [!CAUTION]
> Running `npm run prisma:seed` (`prisma/seed.ts`) creates 8 sample accounts (`admin@campusfix.edu`, `unithead@campusfix.edu`, `tech.*@campusfix.edu`, `reporter*@campusfix.edu`) all sharing the demo password `Password123!`.
> **Before any production launch**:
> 1. Do **not** run `prisma/seed.ts` against a live production database with sample reporters/tickets.
> 2. Deactivate or delete demo accounts via **Admin -> User Directory** (`/admin/users`), and reset any retained accounts with strong unique passwords.

---

## 3. Running CampusFix (Docker & Local)

### Docker Compose (Full Stack)
```bash
docker compose up --build -d
# Optional demo seed (dev/staging only):
docker compose exec app npm run prisma:seed
```
- Entrypoint (`docker-entrypoint.sh`) waits for Postgres (`5432`), runs `npx prisma db push --skip-generate`, and launches `npm start` on port `3000`.
- Verify health: `curl -f http://localhost:3000/api/health`

### Local Development
```bash
cp .env.example .env
docker compose up -d postgres
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```

---

## 4. Database Backup & Restore

### Manual PostgreSQL Backup
```bash
# Using Docker Compose Postgres container:
docker compose exec -T postgres pg_dump -U campusfix -d campusfix -F c > campusfix-backup-$(date +%Y%m%d-%H%M%S).dump

# Or plain SQL dump:
docker compose exec -T postgres pg_dump -U campusfix -d campusfix > campusfix-backup-$(date +%Y%m%d).sql
```

### Restore from Backup
```bash
# Custom format (.dump):
cat campusfix-backup-YYYYMMDD-HHMMSS.dump | docker compose exec -T postgres pg_restore -U campusfix -d campusfix --clean --if-exists

# Plain SQL (.sql):
cat campusfix-backup-YYYYMMDD.sql | docker compose exec -T postgres psql -U campusfix -d campusfix
```
> **Uploads Backup**: If Cloudinary is not configured, uploaded photos are stored in `/public/uploads/` on the app filesystem. Mount `/app/public/uploads` as a persistent Docker volume in production if using local disk storage.

---

## 5. CI/CD Pipeline Overview

Defined in [`.github/workflows/ci.yml`](file:///Users/rangga/Documents/Haris/.github/workflows/ci.yml):
1. Spins up ephemeral `postgres:16-alpine` service with health checks.
2. Runs `npm ci` and `npx prisma generate`.
3. Syncs schema (`npx prisma db push --skip-generate`).
4. Runs static quality gates: `npx tsc --noEmit` and `npm run lint`.
5. Runs Jest unit test suite (`npm run test`).
6. Compiles production Next.js build (`npm run build`).
7. Seeds demo data (`npm run prisma:seed`), starts the production server (`npm run start`), polls `GET /api/health` for `200`, runs `npm run test:integration` (Supertest), and executes Newman against `postman/CampusFix.postman_collection.json`.

---

## 6. Known Limitations & Risk Register

| Risk / Limitation | Impact | Mitigation / Next Step |
| :--- | :--- | :--- |
| **No Built-In Login Rate Limiting** | Brute-force attempts against `/api/auth/login` are unthrottled at app layer | Place Nginx / Cloudflare / WAF rate limiting in front of `/api/auth/login` in production. |
| **Local Disk Upload Ephemerality** | When `CLOUDINARY_*` env vars are empty, attachments save to `/public/uploads` inside the container | Configure Cloudinary in production OR mount a persistent volume at `/app/public/uploads`. |
| **External Cron Scheduling Required** | `/api/cron/auto-close` is an HTTP endpoint (`POST`/`GET`), not an in-process timer | Configure cron / GitHub Schedule / Cloud Scheduler hitting `/api/cron/auto-close` with `Authorization: Bearer <CRON_SECRET>` daily. |
| **Verbal Reporter Manual Entry** | Schema requires `Ticket.reporterId` to reference `User`; walk-in manual contacts without accounts attach `reporterName`/`reporterPhone` into ticket description/history under the Admin's `reporterId` | Documented in operational SOP; add optional guest-contact columns if structured reporting on non-registered callers is needed later. |
| **CSRF on Cookie Auth** | Mitigated with `SameSite=lax` + `httpOnly`; no per-form anti-CSRF token | Keep `SameSite=lax` and strict CORS; serve production strictly over HTTPS. |
