# CampusFix — Production Deployment Checklist & Rollback Runbook

- **Document ID**: `OPS-04`
- **System**: CampusFix — Campus Facility Complaint & Service Request System
- **PRD Alignment**: Sections `19.1` (Environments & Pipeline), `19.3` (Deployment Checklist), `19.4` (Rollback Plan), `19.5` (Monitoring), `19.6` (Incident Response), `22` (Project Repository — `04 Release and Deployment`)
- **Production URL**: `https://haris-isapm.vercel.app`
- **Production Branch**: `main` (enforced via `vercel.json`, `scripts/vercel-ignore.sh`, and `.github/CODEOWNERS`)
- **Default Code Owner / Release Reviewer**: `@Rangga207`

---

## 1. Release Lifecycle Overview

Every production deployment on `main` follows the gated workflow below. Non-`main` branches (`bagas`, `develop`, `auxil`, `darrel`, `rangga`, `steve`, `feature/*`) are automatically ignored by Vercel (`scripts/vercel-ignore.sh`) and verified only by GitHub Actions CI.

```mermaid
flowchart LR
    PR["Pull Request to main\n(.github/pull_request_template.md)"] --> CI["CI Quality Gate Pass\n(.github/workflows/ci.yml)"]
    CI --> CODEOWNER["DevOps Approval\n(.github/CODEOWNERS)"]
    CODEOWNER --> PRE["Pre-Deploy Audit\n(DB Backup + Env Vars)"]
    PRE --> DEPLOY["Deploy from main\n(Vercel Production + cd.yml)"]
    DEPLOY --> SMOKE["Post-Deploy Smoke Tests\n(/health, Login, Create/View Ticket)"]
    SMOKE -->|Pass| MON["Monitoring & Stakeholder Notice\n(Evidence Logged in Jira & Drive)"]
    SMOKE -->|Fail| RB["Execute Rollback Plan\n(< 30 min Target Recovery)"]
```

---

## 2. Phase 1 — Pre-Deployment Readiness Gates

Complete and verify every item in this phase **before** merging a release PR into `main` or promoting a deployment in Vercel.

### 2.1 Story Completeness, Code Review & CI Gate

| ID | Checklist Item | Verification Method / Reference | Status | Owner |
| :--- | :--- | :--- | :---: | :--- |
| **PRE-01** | All `Must` stories and defects scoped for the target release (`v0.1` / `v0.2` / `v1.0`) are marked **Done** in Jira. | Jira Sprint Board & Release Scope (`docs/RELEASE_NOTES_v0.1.md`) | [ ] | Product Owner / Scrum Master |
| **PRE-02** | Release Pull Request includes source/target branches, self-check items, and **DevOps / Code Owner approval**. | GitHub PR using `.github/pull_request_template.md` + `.github/CODEOWNERS` (`@Rangga207`) | [ ] | DevOps / Code Owner |
| **PRE-03** | GitHub Actions CI (`build-and-test` in `.github/workflows/ci.yml`) is **green** on both the PR and `main`: `prisma generate`, `prisma db push`, `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`. | GitHub Actions Workflow Run URL | [ ] | Developer / CI |
| **PRE-04** | Release notes are drafted and up to date with version, date, stories, fixes, known issues, and rollback baseline commit/tag. | `docs/RELEASE_NOTES_v0.1.md` (or release-specific version file) | [ ] | Release Coordinator |

### 2.2 Database Migration & Backup Gate (Supabase PostgreSQL)

| ID | Checklist Item | Verification Method / Reference | Status | Owner |
| :--- | :--- | :--- | :---: | :--- |
| **DB-01** | `prisma/schema.prisma` changes reviewed; `binaryTargets` includes `"native"` and `"rhel-openssl-3.0.x"` for Vercel Node serverless runtime. | `prisma/schema.prisma` | [ ] | Backend / DevOps |
| **DB-02** | Schema changes tested against a non-production database or staging copy prior to production cutover (`npx prisma db push` / migration check). | Local or staging PostgreSQL test output | [ ] | Backend / DevOps |
| **DB-03** | **Pre-deploy database backup / snapshot taken** in Supabase before applying schema or seed updates. | Supabase Dashboard -> **Database -> Backups** screenshot/timestamp | [ ] | DevOps |
| **DB-04** | Schema changes are backward-compatible where possible to allow safe rollback without data loss (PRD 19.4). | Migration / schema diff review | [ ] | Backend |

### 2.3 Production Environment Variables & Secrets Audit (Vercel)

Verify all variables in **Vercel Dashboard -> Project Settings -> Environment Variables** (`Production` scope).

> [!CAUTION]
> Never wrap copied `.env` values in double quotes (`"..."`) or include `KEY=` prefixes inside the Vercel Dashboard **Value** field. For example, a quoted `DATABASE_URL` causes Prisma initialization to fail with `the URL must start with the protocol postgresql:// or postgres://`.

| Variable | Required | Production Configuration Standard | Verified |
| :--- | :---: | :--- | :---: |
| `DATABASE_URL` | **Yes** | Supabase **Transaction Pooler** IPv4-compatible URI (port `6543`) ending with `?pgbouncer=true&sslmode=require`. Do **not** use the IPv6-only `db.<ref>.supabase.co:5432` direct host in Vercel Serverless Functions. | [ ] |
| `DIRECT_URL` | Optional | Supabase direct/session URI (`port 5432`, `?schema=public&sslmode=require`) for CLI schema maintenance outside serverless runtime. | [ ] |
| `JWT_SECRET` | **Yes** | Cryptographically random secret (minimum 16 characters; 32+ characters recommended) for `jose` HS256 session cookies. | [ ] |
| `APP_VERSION` | **Yes** | Matches current release version (e.g., `0.1.0` or `1.0.0`), exposed via `GET /health` and `GET /api/health`. | [ ] |
| `EMERGENCY_PHONE` / `NEXT_PUBLIC_EMERGENCY_PHONE` | Recommended | Campus emergency contact number displayed on `/login` and `/requests/new` (`BR-07`). | [ ] |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | **Recommended in Prod** | Required for persistent `BEFORE` / `AFTER` photo uploads (`US-03`, `US-10`) because Vercel serverless `/public/uploads` is ephemeral/read-only. | [ ] |
| `CRON_SECRET` | Recommended | Bearer token authenticating scheduled calls to `POST /api/cron/auto-close` (`US-23`). | [ ] |
| `RESEND_API_KEY` or `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` + `EMAIL_FROM` + `APP_URL` | Recommended (`CR-01` / `US-22`) | Enables Critical ticket email alerts to active Administrators via Resend API or Nodemailer SMTP. | [ ] |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL` | Optional | Set when Supabase client/auth/storage project metadata is used. | [ ] |
| Vercel System Env Vars (`VERCEL_GIT_COMMIT_REF`) | **Yes** | **Automatically expose System Environment Variables** enabled in Vercel Project Settings so `scripts/vercel-ignore.sh` enforces `main`-only builds. | [ ] |

---

## 3. Phase 2 — Production Deployment Execution

| ID | Step | Command / Platform Action | Status | Owner |
| :--- | :--- | :--- | :---: | :--- |
| **DEP-01** | Record the current stable production deployment ID and git commit SHA/tag before deploying (used as instant rollback target). | Vercel Dashboard -> **Deployments** + `git rev-parse --short origin/main` | [ ] | Release Coordinator |
| **DEP-02** | Merge approved release Pull Request into `main`. | GitHub PR Merge (no bypass of branch protection) | [ ] | DevOps / Maintainer |
| **DEP-03** | Confirm `.github/workflows/cd.yml` (`quality-gate` and `deploy-vercel`) passes on `main`. | GitHub Actions -> `CD - Deploy Production (main)` | [ ] | DevOps |
| **DEP-04** | Confirm Vercel Production build completes with status **Ready** and aliases `https://haris-isapm.vercel.app`. | Vercel Dashboard -> Deployment **Ready** | [ ] | DevOps |
| **DEP-05** | Tag the deployed commit on `main` (e.g., `git tag v0.1.0 && git push origin v0.1.0`) for release traceability. | Git Tag on `main` | [ ] | Release Coordinator |

---

## 4. Phase 3 — Post-Deployment Smoke Tests & Verification (PRD 19.3 & `TC-020`)

Execute smoke checks immediately after deployment reaches **Ready**.

### 4.1 Automated Smoke Test Suite

Run the repository smoke test script against production (`scripts/smoke-test.mjs`):

```bash
# Full smoke test (health, login page, cookie auth, tickets, buildings, categories)
BASE_URL=https://haris-isapm.vercel.app npm run smoke-test

# Health + /login reachability only (if demo credentials are disabled in production)
BASE_URL=https://haris-isapm.vercel.app npm run smoke-test -- --health-only
```

### 4.2 Manual & Functional Smoke Matrix

| ID | Check | Expected Result | Status | Verified By |
| :--- | :--- | :--- | :---: | :--- |
| **SMK-01** | `GET /health` & `GET /api/health` (`TC-020`) | HTTP `200 OK`; JSON payload contains `"status": "ok"`, `"database": "connected"`, `"version"`, and `"uptime"`. | [ ] | DevOps / QA |
| **SMK-02** | Role-Based Login (`US-01`) | Valid credentials authenticate (`200 OK`), set `httpOnly` `campusfix_session` cookie, and redirect by role (`/requests`, `/inbox`, `/jobs`, `/dashboard`). | [ ] | QA |
| **SMK-03** | Create Ticket Flow (`US-02`, `US-03`) | Reporter creates a ticket via `/requests/new` (cascade Building -> Room -> Category); unique `CF-YYYYMM-NNNN` ticket number generated and visible in `/requests`. | [ ] | QA |
| **SMK-04** | View & Update Ticket (`US-04`, `US-06`, `US-10`) | Ticket detail page (`/requests/[id]`, `/tickets/[id]`, or `/jobs/[id]`) renders metadata, attachments, and `TicketStatusHistory` timeline cleanly without `500` errors. | [ ] | QA |

---

## 5. Phase 4 — Monitoring, Stakeholder Notice & Evidence Archival (PRD 19.5)

| ID | Activity | Verification Criteria | Status | Owner |
| :--- | :--- | :--- | :---: | :--- |
| **MON-01** | Uptime monitoring active on `/health` (PRD 19.5) | External uptime monitor polls `https://haris-isapm.vercel.app/health` every **5 minutes** with team email alerting enabled. | [ ] | DevOps |
| **MON-02** | Platform log inspection (first 15–60 minutes) | Vercel Function Logs and Supabase Database Logs reviewed; zero unhandled `5xx` errors or `PrismaClientInitializationError` entries. | [ ] | DevOps |
| **MON-03** | Stakeholder release announcement | Release summary, live URL (`https://haris-isapm.vercel.app`), version, and known issues communicated to team / unit stakeholders / lecturer. | [ ] | Product Owner / Release Coordinator |
| **MON-04** | Evidence uploaded to Jira & Google Drive | Deployment checklist, screenshots, CI/CD logs, and smoke-test output attached to Jira (`[OPS-04]`) and stored in Drive **`04 Release and Deployment`** (PRD Section 22). | [ ] | Release Coordinator |

---

## 6. Rollback Plan & Incident Escalation Reference (PRD 19.4 & 19.6)

### 6.1 Rollback Triggers & Ownership

- **Triggers**:
  1. Post-deploy smoke test fails (`/health` returns `503` / `database: "disconnected"`, login fails, or ticket creation/viewing is broken).
  2. Data corruption or broken authorization (`401`/`403` regression) is detected.
  3. Any **Sev 1** or **Sev 2** critical defect is discovered within the first hour of deployment.
- **Decision Owner**: **DevOps / Release Coordinator** with **Product Owner approval**.
- **Target Recovery Time**: **Under 30 minutes**.

### 6.2 Rollback Procedure

1. **Application Rollback (Vercel)**:
   - Open **Vercel Dashboard -> Deployments**, locate the previous stable `Ready` deployment (`PRE-ROLLBACK` target recorded in `DEP-01`), and select **Instant Rollback**, **OR**
   - Open an urgent Pull Request on GitHub running `git revert <release-merge-commit-sha>` into `main` so Vercel builds the previous known-good state.
2. **Database Rollback (Supabase)**:
   - If the release included schema or data changes that caused errors, restore the pre-deploy backup taken in **`DB-03`** from **Supabase Dashboard -> Database -> Backups** or apply the tested backward-compatible down-migration.
3. **Post-Rollback Verification & Incident Logging**:
   - Re-run `BASE_URL=https://haris-isapm.vercel.app npm run smoke-test -- --health-only` and verify login works.
   - Notify stakeholders of rollback completion.
   - Open an incident ticket and record Root Cause Analysis (**RCA**) and Corrective & Preventive Actions (**CAPA**) using PRD Section 19.6 severity definitions:

| Severity | Definition | Target Response |
| :--- | :--- | :--- |
| **Sev 1** | System down or data loss | Immediate (< 15 min), continuous work until restored |
| **Sev 2** | Major feature broken, no workaround | Within 1 hour |
| **Sev 3** | Minor bug, workaround exists | Next sprint / patch release |
| **Sev 4** | Cosmetic or documentation issue | Backlog |

---

## 7. Release Execution Sign-Off Record

Fill out one row per production release (`v0.1`, `v0.2`, `v1.0`) and attach screenshots to Jira / Google Drive.

| Field | Release Entry |
| :--- | :--- |
| **Release Version / Tag** | `v0.1.0` *(update per release)* |
| **Jira Ticket Reference** | `[OPS-04]` / `[T-04a]` |
| **Deployment Date & Time (UTC+7)** | `YYYY-MM-DD HH:MM` |
| **Git `main` Commit SHA** | `<merge-commit-sha>` |
| **Previous Stable Rollback SHA / Deployment ID** | `e20575e` / `<vercel-deployment-id>` |
| **CI Run URL (`ci.yml`)** | `<github-actions-ci-url>` |
| **CD Run URL (`cd.yml`)** | `<github-actions-cd-url>` |
| **Health Check Verification (`GET /health`)** | `[ ] 200 OK | database=connected` |
| **Smoke Test Execution Result** | `[ ] Passed (npm run smoke-test)` |
| **DevOps / Release Coordinator Sign-Off** | `@Rangga207` — `Pending / Approved` |
| **Product Owner Sign-Off** | `<name>` — `Pending / Approved` |
