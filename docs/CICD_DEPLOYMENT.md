# CampusFix — CI/CD, Deployment Concept, Deployment Progress & Database Concept

This document describes the **CI/CD architecture**, **free-tier deployment concept**, **current deployment progress**, and **database design** for **CampusFix** (Campus Facility Complaint & Service Request System).

---

## 1. CI/CD Documentation

CampusFix uses **GitHub Actions**, **GitHub Governance (CODEOWNERS & Branch Protection)**, and **Vercel Deployment Guards** to ensure that only reviewed, tested, and approved code reaches production.

### 1.1 Branching Strategy & Governance

| Branch | Purpose | Deployment Target | Merge Policy |
| :--- | :--- | :--- | :--- |
| `main` | Production branch (default) | **Vercel Production** (auto-deployed) | Direct push blocked; requires Pull Request + passing CI + DevOps approval |
| `develop` | Integration / staging branch | None (CI verification only) | Pull Request from developer branches + passing CI |
| `auxil`, `bagas`, `darrel`, `rangga`, `steve` (and `feature/*`) | Developer working branches | **Blocked on Vercel** | Developers push freely to their own branches and open PRs to `develop` or `main` |

```mermaid
flowchart LR
    DEV["Developer Branches\n(bagas, auxil, darrel, rangga, steve)"] -->|Push| BLOCK["Vercel Deployment Blocked\n(vercel.json + vercel-ignore.sh)"]
    DEV -->|Open Pull Request| CI["GitHub Actions CI\n(.github/workflows/ci.yml)"]
    CI -->|build-and-test Passed| REVIEW["DevOps / Code Owner Review\n(.github/CODEOWNERS)"]
    REVIEW -->|Approved & Merged| MAIN["main Branch"]
    MAIN -->|Push Trigger| CD["GitHub Actions CD\n(.github/workflows/cd.yml)"]
    CD -->|quality-gate Passed| VERCEL["Vercel Production Deployment\n(Next.js App)"]
```

### 1.2 Continuous Integration (`.github/workflows/ci.yml`)

- **Triggers**:
  - `pull_request` targeting `main` or `develop`
  - `push` to `develop`
  - `workflow_call` (reusable workflow invoked by the CD pipeline)
- **Concurrency**: Uses `ci-${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true` on non-`main` branches to cancel stale runs when new commits are pushed.
- **Test Database Service**: Spins up an ephemeral `postgres:16-alpine` container with a `pg_isready` health check.
- **Job `build-and-test` Steps**:
  1. Checkout repository (`actions/checkout@v4`) and set up Node.js 20 with npm cache (`actions/setup-node@v4`).
  2. Install dependencies cleanly (`npm ci`).
  3. Generate Prisma Client (`npx prisma generate`).
  4. Synchronize schema against the CI PostgreSQL service (`npx prisma db push --skip-generate`).
  5. Run strict TypeScript typecheck (`npx tsc --noEmit`).
  6. Run ESLint (`npm run lint`).
  7. Run Jest unit test suites (`npm run test` — 9 suites, 64 tests).
  8. Build production Next.js bundle (`npm run build`).

### 1.3 Continuous Deployment (`.github/workflows/cd.yml`)

- **Triggers**: `push` to `main` only (plus `workflow_dispatch` restricted to `refs/heads/main`).
- **Concurrency**: `cd-production` with `cancel-in-progress: false` so active production deployments are never interrupted mid-flight.
- **Jobs**:
  1. `quality-gate`: Calls `./.github/workflows/ci.yml` via `workflow_call` as a final verification gate on `main`.
  2. `deploy-vercel` (`needs: quality-gate`):
     - If `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` are configured in GitHub Repository Secrets, it runs `vercel pull --yes --environment=production`, `vercel build --prod`, and `vercel deploy --prebuilt --prod`.
     - If those secrets are not configured, the step exits cleanly with a summary note so Vercel's native GitHub integration handles the `main` deployment without duplicate failures.

### 1.4 Vercel `main`-Only Enforcement (`vercel.json` & `scripts/vercel-ignore.sh`)

To prevent Vercel from creating preview deployments for individual developer branches (`bagas`, `auxil`, `darrel`, `rangga`, `steve`, `develop`, or any new branch):

1. **`vercel.json`**:
   - Sets `buildCommand` to `"npx prisma generate && npm run build"` (paired with `"postinstall": "prisma generate"` in `package.json`).
   - Explicitly sets `git.deploymentEnabled` to `false` for `develop`, `auxil`, `bagas`, `darrel`, `rangga`, and `steve`.
   - Sets `ignoreCommand` to `"bash scripts/vercel-ignore.sh"` as a strict catch-all whitelist.
2. **`scripts/vercel-ignore.sh`**:
   - Reads `$VERCEL_GIT_COMMIT_REF`.
   - Exits with code `1` (proceed with build) **only** when the branch is `main`.
   - Exits with code `0` (skip/cancel build) for every other branch.

### 1.5 DevOps Approval & GitHub Branch Protection

- **`.github/CODEOWNERS`**: Designates `@Rangga207` as the default Code Owner and maintainer for the repository, including critical infrastructure paths (`/.github/`, `/vercel.json`, `/scripts/`, `/prisma/`).
- **`.github/pull_request_template.md`**: Standardizes every Pull Request with source/target branch metadata, a developer self-check checklist, and a DevOps approval checklist.
- **Required GitHub Repository Settings** (configured in GitHub UI under **Settings -> Branches** for `main`):
  - Enable **Require a pull request before merging** (`Require approvals`: minimum `1`, `Dismiss stale pull request approvals`, `Require review from Code Owners`).
  - Enable **Require status checks to pass before merging** (`Require branches to be up to date`, select status check `build-and-test`).
  - Enable **Do not allow bypassing the above settings** to block direct pushes to `main`.

---

## 2. Deployment Concept (100% Free-Tier Cloud Architecture)

CampusFix is designed to run at **zero infrastructure cost** by separating compute, relational database, object storage, and scheduled maintenance across free-tier managed services:

```mermaid
flowchart TB
    USER["Users (Reporter, Admin, Technician, Unit Head)"] -->|HTTPS| VERCEL["Vercel Hobby Plan (Free)\nNext.js 14 App Router + Middleware + API Routes"]
    VERCEL -->|Prisma + Transaction Pooler :6543| SUPABASE["Supabase Free Tier\nManaged PostgreSQL 16 (500 MB)"]
    VERCEL -->|Image Upload API| CLOUDINARY["Cloudinary Free Tier\n(Before/After Evidence Photos)"]
    CRON["External Cron / GitHub Actions\n(Daily HTTP POST + CRON_SECRET)"] -->|POST /api/cron/auto-close| VERCEL
```

### 2.1 Architectural Components

1. **Application Tier — Vercel (Hobby Plan, Free)**:
   - Runs Next.js 14 (`next start` / serverless functions), React Server Components, Edge Middleware (`middleware.ts`), and all REST API handlers (`app/api/*`).
   - Authentication uses custom `bcryptjs` password hashing and `jose` HS256 JWT tokens stored in `httpOnly`, `SameSite=lax` cookies (`campusfix_session` in `lib/auth.ts`), with `secure: true` enforced automatically in production over Vercel's HTTPS.
2. **Database Tier — Supabase (Free Tier PostgreSQL)**:
   - Provides managed PostgreSQL 16 (500 MB storage limit).
   - **Dual Connection String Pattern**:
     - **Transaction Pooler (port `6543`, `?pgbouncer=true`)**: Used as `DATABASE_URL` in Vercel's serverless runtime to prevent connection exhaustion and avoid IPv6-only direct connection issues.
     - **Session Pooler (port `5432`, `*.pooler.supabase.com`)**: Used locally or in CI/CD when running `npx prisma db push` and `npm run prisma:seed`.
   - *Operational Note*: Supabase Free Tier automatically pauses projects after 7 consecutive days of database inactivity; this can be resumed from the Supabase dashboard or prevented with a periodic scheduled ping to `GET /api/health`.
3. **Media Storage Tier — Cloudinary (Free Tier)**:
   - `lib/storage.ts` enforces a 5 MB size cap and `image/jpeg`, `image/png`, `image/jpg` MIME validation.
   - Because Vercel's serverless filesystem is read-only/ephemeral, production uploads must use **Cloudinary** (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) rather than the local `/public/uploads` disk fallback.
4. **Scheduled Auto-Closure — `/api/cron/auto-close`**:
   - `middleware.ts` exempts `/api/cron` from session-cookie redirects so an external free scheduler (e.g., `cron-job.org` or GitHub Actions schedule) can invoke `POST /api/cron/auto-close` using `Authorization: Bearer <CRON_SECRET>`.

### 2.2 Production Environment Variables

| Variable | Required | Source / Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | Supabase Transaction Pooler URI (port `6543`, `?pgbouncer=true`) |
| `JWT_SECRET` | Yes | Random secret (minimum 16 chars; recommended 32+ chars) for `jose` JWT signing |
| `APP_VERSION` | Optional (`1.0.0`) | Returned by `GET /api/health` |
| `EMERGENCY_PHONE` / `NEXT_PUBLIC_EMERGENCY_PHONE` | Optional | Campus emergency hotline displayed on `/login` and `/requests/new` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Recommended in Prod | Required for persistent photo uploads on Vercel serverless |
| `CRON_SECRET` | Recommended in Prod | Bearer token protecting `/api/cron/auto-close` |

---

## 3. Deployment Progress

### 3.1 Completed Milestones (Codebase, Local Setup & CI/CD)

- [x] **Local Environment & Database Setup**: Configured `.env`, provisioned local PostgreSQL `campusfix` role/database, pushed Prisma schema, and seeded master data + ~25 demo tickets (`npm run prisma:seed`).
- [x] **Local Runtime Verification**: Verified `GET /api/health` (`200 OK`, `"database": "connected"`), `GET /login` (`200 OK`), and `POST /api/auth/login` (`200 OK` with `campusfix_session` cookie).
- [x] **Serverless & Production Readiness Fixes**:
  - Added `"postinstall": "prisma generate"` in `package.json`.
  - Updated `middleware.ts` to exempt `/api/cron` so `CRON_SECRET` bearer authentication reaches `/api/cron/auto-close`.
- [x] **CI/CD & Branching Alignment**:
  - Updated `.github/workflows/ci.yml` to run on PRs to `main`/`develop`, pushes to `develop`, and `workflow_call`.
  - Created `.github/workflows/cd.yml` for `main`-only production quality gates and Vercel deployment.
  - Added `vercel.json` and `scripts/vercel-ignore.sh` to block non-`main` deployments on Vercel.
  - Added `.github/CODEOWNERS` and `.github/pull_request_template.md` for DevOps PR approval governance.
- [x] **Automated Verification Passed**:
  - `npx tsc --noEmit` — passed with 0 errors
  - `npm run lint` — passed with 0 warnings/errors
  - `npm test` — 9 test suites, 64 tests passed
  - `npx prisma generate && npm run build` — passed (18/18 App Router pages & API routes compiled)
  - `scripts/vercel-ignore.sh` — verified exit `1` for `main` and exit `0` for `bagas` and `develop`

### 3.2 Remaining Cloud Provisioning Steps (Manual Platform Setup)

- [ ] **GitHub**: Push CI/CD changes to `main` and enable Branch Protection Rules on `main` (require PR, require 1+ DevOps/Code Owner approval, require `build-and-test` status check).
- [ ] **Supabase**: Create free project, copy Transaction & Session Pooler URLs, and run `npx prisma db push` + `npm run prisma:seed` against the Session Pooler.
- [ ] **Cloudinary**: Create free account and obtain `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
- [ ] **Vercel**: Import GitHub repository, enable **Automatically expose System Environment Variables** (needed for `VERCEL_GIT_COMMIT_REF`), configure all production environment variables, deploy `main`, and verify `GET /api/health`.
- [ ] **Optional Automation**: Add `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` to GitHub Secrets (if using GitHub Actions CLI deployment) and configure a daily cron trigger for `POST /api/cron/auto-close`.

---

## 4. Database Concept

CampusFix uses a normalized **PostgreSQL** relational schema managed via **Prisma ORM** (`prisma/schema.prisma`), consisting of **12 models** and **5 enums**, designed for strict auditability, SLA tracking, and role-based workflows.

### 4.1 Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    User ||--o{ Ticket : "reports (reporterId)"
    User ||--o{ Ticket : "creates (createdById)"
    User ||--o{ Ticket : "assigned to (assigneeId)"
    User ||--o{ TicketAttachment : "uploads"
    User ||--o{ TicketStatusHistory : "changes status"
    User ||--o{ TicketAssignment : "tech / assigner"
    User ||--o{ Notification : "receives"

    Building ||--o{ Room : "contains"
    Building ||--o{ Ticket : "located in"
    Room ||--o{ Ticket : "occurs in"
    Category ||--o{ Ticket : "categorizes"

    Ticket ||--o{ Ticket : "parentTicketId (MERGED)"
    Ticket ||--o{ TicketAttachment : "has attachments"
    Ticket ||--o{ TicketStatusHistory : "logs transitions"
    Ticket ||--o{ TicketAssignment : "tracks assignments"
    Ticket ||--o{ Notification : "triggers"
    Ticket ||--o| Feedback : "receives 1-to-1"
```

### 4.2 Core Data Models & Enums

| Group | Models / Enums | Key Design Concept |
| :--- | :--- | :--- |
| **Identity & Access** | `User`, `Role` (`REPORTER`, `ADMIN`, `TECHNICIAN`, `UNIT_HEAD`) | UUID primary key, `bcrypt` `passwordHash`, optional `specialization` (`electrical`, `plumbing`, `HVAC`, `general`) for technician routing, soft deactivation via `isActive`. |
| **Campus Spatial Master** | `Building`, `Room` | `Building.code` is unique; `Room` cascades on building delete and enforces `@@unique([buildingId, name])` to prevent duplicate room names within a building. |
| **Taxonomy & SLA** | `Category`, `SlaPolicy`, `Priority` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) | Each category defines a `defaultPriority`. `SlaPolicy` stores unique per-priority `responseHours` and `resolutionHours`. |
| **Core Ticketing** | `Ticket`, `Channel` (`WEB`, `WHATSAPP`, `WALK_IN`, `PHONE`), `TicketMonthlySequence` | Stores both UUID `id` and atomic monthly `ticketNo` (`CF-YYYYMM-NNNN`). Tracks `reporterId` vs `createdById` (for admin walk-in/phone intake), `isSafetyHazard` (auto-escalates priority to `CRITICAL`), `targetDate`, `resolvedAt`, `closedAt`, `holdReason`, and self-referential `parentTicketId` for duplicate merging. |
| **Lifecycle & Audit** | `TicketStatus` (12 states), `TicketStatusHistory`, `TicketAssignment` | Full append-only audit log (`fromStatus`, `toStatus`, `changedById`, `note`) and historical assignment tracking (`assignedAt`, `unassignedAt`). |
| **Evidence & Engagement** | `TicketAttachment` (`BEFORE` / `AFTER`), `Notification`, `Feedback` | Stores Cloudinary/local URLs with uploader provenance, per-user notifications (`isRead`), and 1-to-1 ticket satisfaction feedback (`rating` 1–5, `comment`). |

### 4.3 Key Database & Domain Mechanics

1. **Atomic Ticket Numbering (`TicketMonthlySequence` + `lib/ticket-no.ts`)**:
   - Uses an atomic `upsert` (`increment: 1`) inside a Prisma database transaction (`db.$transaction`) keyed by `YYYYMM`, guaranteeing collision-free sequential ticket numbers (`CF-202611-0001`) even under concurrent submissions.
2. **State Machine Integrity (`TicketStatus` + `lib/ticket-state.ts`)**:
   - Tickets move across 12 states: `SUBMITTED`, `NEEDS_INFO`, `TRIAGED`, `ASSIGNED`, `IN_PROGRESS`, `ON_HOLD`, `RESOLVED`, `CLOSED`, `REOPENED`, `REJECTED`, `MERGED`, `CANCELLED`.
   - Terminal states (`CLOSED`, `REJECTED`, `MERGED`, `CANCELLED`) cannot transition further. Every valid state transition is paired with a role check (`allowedRoles`) and written atomically alongside a `TicketStatusHistory` record.
3. **Duplicate Detection & Self-Referential Merging (`lib/closure-service.ts`)**:
   - Open tickets sharing the same `roomId` and `categoryId` are surfaced as potential duplicates.
   - Admins can merge a `SUBMITTED` ticket into a primary ticket (`status = MERGED`, `parentTicketId = primaryTicketId`) and notify the reporter.
4. **SLA, Overdue & Auto-Close Logic (`lib/priority.ts`, `lib/overdue.ts`, `lib/closure-service.ts`)**:
   - Safety hazards (`isSafetyHazard = true`) automatically escalate suggested priority to `CRITICAL`.
   - Target completion dates exclude weekends (Mon–Fri, `16:00` end-of-day cutoff).
   - A ticket is considered overdue only when `targetDate < now` and its status is neither `RESOLVED` nor a terminal status.
   - Resolved tickets allow reporter confirmation (with optional 1–5 `Feedback`) or reopening within a **72-hour (3-day) window** (`AUTO_CLOSE_WINDOW_HOURS = 72`); tickets remaining in `RESOLVED` beyond 72 hours are automatically transitioned to `CLOSED` by `/api/cron/auto-close`.
5. **Query Performance Indexing (`Ticket` & `TicketStatusHistory`)**:
   - Composite indexes on `Ticket` (`[status, priority]`, `[assigneeId, status]`, `[reporterId]`, `[buildingId, categoryId]`) optimize Admin inbox filtering, Technician job queues, Reporter request lists, and Unit Head analytics.
   - Composite index on `TicketStatusHistory` (`[ticketId, createdAt]`) ensures fast chronological timeline retrieval.
