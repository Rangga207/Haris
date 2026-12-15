# CampusFix — Technical Handover Document

- **System:** CampusFix — Campus Facility Complaint & Service Request System
- **Release Baseline:** `v1.0` Pre-Handover (`v0.2` Sprint 2 UAT + UI/UX Redesign, Self-Registration & Supabase Storage Hardening)
- **Production URL:** `https://haris-isapm.vercel.app`
- **Repository Owner / Maintainer:** `@Rangga207` / CampusFix Engineering Team (`bagas`, `auxil`, `darrel`, `rangga`, `steve`)
- **Handover Date:** `2026-12-15`

---

## 1. Architecture Overview & Technology Stack

CampusFix is a full-stack monolithic TypeScript application built on Next.js App Router, backed by Supabase PostgreSQL (via Prisma ORM) and Supabase Object Storage.

```mermaid
flowchart TB
    Browser["Web & Mobile Browsers\n(Desktop Sidebar / Mobile Bottom Dock)"] --> MW["Next.js Edge Middleware\n(middleware.ts — JWT & RBAC Guard)"]
    MW --> Pages["App Router SSR Pages\n(/requests, /jobs, /inbox, /dashboard, /admin/*)"]
    MW --> API["REST API Route Handlers\n(/api/auth/*, /api/tickets/*, /api/reports/export)"]
    API --> Services["Domain Services Layer\n(ticket-service.ts, ticket-state.ts, priority.ts, overdue.ts)"]
    Services --> Prisma["Prisma Client 5.22.0\n(rhel-openssl-3.0.x + native)"]
    Prisma --> SupaDB[("Supabase PostgreSQL\nPooler :6543 (Runtime) / Direct :5432 (CLI)")]
    API --> Storage["Object Storage Layer (lib/storage.ts)"]
    Storage --> SupaBucket[("Supabase Storage Bucket\ncampusfix-attachments (Public Read)")]
    Services --> Email["CR-01 Alert Mailer (lib/email.ts)\nResend HTTPS / Nodemailer SMTP"]
```

### Core Dependency Inventory (`package.json`)

| Layer | Technology / Package | Version | Purpose |
| :--- | :--- | :--- | :--- |
| Framework | `next` / `react` / `react-dom` | `14.2.24` / `18.3.1` | App Router SSR/RSC, Edge Middleware, API Route Handlers |
| Language & Validation | `typescript` / `zod` | `^5.6.3` / `^3.23.8` | Strict type safety, API & environment schema validation |
| ORM & Database | `prisma` / `@prisma/client` | `^5.22.0` | Schema management, relational transactions, PostgreSQL driver |
| Auth & Security | `jose` / `bcryptjs` | `^5.9.6` / `^2.4.3` | HS256 JWT cookies (`campusfix_session`, 7d TTL), salted password hashes |
| Email Alerts (`CR-01`) | `nodemailer` / Resend REST | `^10.6.7` | Critical hazard alert delivery (`US-22`) with exponential backoff retries |
| UI & Icons | `tailwindcss` / `lucide-react` / `clsx` / `tailwind-merge` | `^3.4.15` / `^0.460.0` | Architectural Editorial design tokens (`#E9E5DA`, `#F7F5EF`, `#291916`, `#4A201D`) |
| Dates & Testing | `date-fns` / `jest` / `ts-jest` | `^3.6.0` / `^29.7.0` | Working-day SLA date math and unit/route regression tests |

---

## 2. Repository & Module Map

| Directory / File | Responsibility |
| :--- | :--- |
| `app/(auth)/` | Public `login` & `register` pages rendering `components/features/auth-portal.tsx`. |
| `app/(reporter)/` | Reporter portal routes: `/requests`, `/requests/new`, `/requests/new/success`, `/requests/[id]`. |
| `app/(technician)/` | Technician portal routes (`force-dynamic`): `/jobs`, `/jobs/[id]`. |
| `app/(admin)/` | Dispatcher & setup routes: `/inbox`, `/tickets/new`, `/tickets/[id]`, `/admin/master-data`, `/admin/users`. |
| `app/(head)/dashboard/` | Unit Head executive dashboard with interactive KPIs, SVG donut/trend charts, and unresolved audit table. |
| `app/(common)/notifications/` | Role-aware activity feed (`/notifications`) linking each role to its respective detail route. |
| `app/api/` | REST JSON & multipart API endpoints (documented in `docs/API_CONTRACT.md` + `POST /api/auth/register`). |
| `components/layout/` | Persistent shell (`app-shell.tsx`), desktop sidebar (`sidebar.tsx`), sticky header (`top-bar.tsx`), mobile bottom dock + sheet (`mobile-bottom-nav.tsx`). |
| `components/features/` | Domain client workspaces (`triage-panel.tsx`, `technician-action-panel.tsx`, `dashboard-charts.tsx`, `users-manager.tsx`, `master-data-manager.tsx`, etc.). |
| `components/ui/` | Reusable accessible primitives (`button.tsx`, `confirm-dialog.tsx`, `file-dropzone.tsx`, `toast.tsx`, `ticket-progress-stepper.tsx`, `animated-number.tsx`). |
| `lib/` | Business logic: `auth.ts`, `rbac.ts`, `db.ts`, `env.ts`, `validators.ts`, `storage.ts`, `ticket-service.ts`, `ticket-state.ts`, `priority.ts`, `overdue.ts`, `notifications.ts`, `email.ts`, `client-api.ts`. |
| `prisma/` | `schema.prisma`, `seed.ts` (8 users, 5 buildings, 30 rooms, 9 categories, 4 SLA policies, 25 sample tickets). |
| `scripts/` | `vercel-ignore.sh` (`main`-only Vercel build gate), `smoke-test.mjs` (post-deploy health/auth checks). |
| `tests/unit/` | 14 Jest unit test suites (97 tests) covering auth, register, RBAC, state machine, SLA, CSV, storage, email alerts, and status routes. |

---

## 3. Authentication, Authorization & State Machine

### 3.1 Session Lifecycle & Middleware (`middleware.ts`, `lib/auth.ts`, `lib/rbac.ts`)
- **Cookie:** `campusfix_session` (`httpOnly: true`, `sameSite: "lax"`, `secure` in production, 7-day expiry, HS256 signed with `JWT_SECRET`).
- **Public Paths:** `/login`, `/register`, `/health`, `/api/health`, `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/cron/*`.
- **RBAC Enforcement:**
  1. Edge middleware validates JWT and checks `canAccessPath(user.role, pathname)` before rendering pages.
  2. API route handlers re-verify `getSession()`, enforce role rules, and scope queries (`REPORTER` -> `reporterId === userId`; `TECHNICIAN` -> `assigneeId === userId`).
  3. Public self-registration (`POST /api/auth/register`) validates inputs via `registerSchema` and **hardcodes `role: Role.REPORTER`**, ignoring any client-supplied role field.

### 3.2 Ticket Lifecycle & Numbering (`lib/ticket-state.ts`, `lib/ticket-no.ts`)
- **Ticket Numbers:** Generated atomically inside `db.$transaction` via `TicketMonthlySequence` (`upsert` increment per `YYYYMM`), yielding zero collisions under concurrent submissions (`CF-YYYYMM-NNNN`).
- **Terminal Statuses:** `CLOSED`, `REJECTED`, `MERGED`, `CANCELLED` (mutations locked).
- **Mandatory Rules Enforced Server-Side (`lib/ticket-service.ts`):**
  - Priority override away from `calculateSuggestedPriority()` requires a justification `reason`.
  - Technician `ON_HOLD` requires `reason`; `RESOLVED` requires `note` (completion details).
  - Reporter reopening is allowed **within 72 hours (`isWithinReopenWindow`)** of `resolvedAt` (`lib/closure-window.ts`).
  - Technician progression from `ASSIGNED` / `ON_HOLD` -> `IN_PROGRESS` and status updates trigger `revalidatePath` across `/jobs`, `/inbox`, `/requests`, and `/dashboard`.

---

## 4. Database & Cloud Storage Infrastructure

### 4.1 Supabase PostgreSQL (`prisma/schema.prisma`)
- **Models (`10`):** `User`, `Building`, `Room`, `Category`, `Ticket`, `TicketAttachment`, `TicketStatusHistory`, `TicketAssignment`, `Notification`, `Feedback`, `SlaPolicy`, `TicketMonthlySequence`. *(12 Prisma tables total including `SlaPolicy` & `TicketMonthlySequence`.)*
- **Connection Routing (Critical for Vercel):**
  - **`DATABASE_URL` (Runtime / Vercel Serverless):** Must point to Supabase **Transaction Pooler** on port `6543` (`?pgbouncer=true&sslmode=require`), which supports IPv4 serverless connections.
  - **`DIRECT_URL` (CLI Maintenance / Migrations):** Direct host on port `5432` for `npx prisma db push` / migrations from local or CI environments supporting direct connections.
  - **`binaryTargets`:** Includes both `"native"` (macOS/local dev) and `"rhel-openssl-3.0.x"` (Vercel Linux runtime).

### 4.2 Supabase Object Storage (`lib/storage.ts`)
- **Bucket:** `campusfix-attachments` (public read, `5 MB` limit, allowed MIME types `image/jpeg`, `image/png`).
- **Folder Structure:** `tickets/before/<timestamp>-<hex>.<ext>` and `tickets/after/<timestamp>-<hex>.<ext>`.
- **Binary Validation:** `validateImageBuffer()` inspects binary magic bytes (`89 50 4E 47` for PNG, `FF D8 FF` for JPEG) before upload, rejecting spoofed extensions or empty/oversized files (`> 5 MB`).
- **Serverless Safety:**
  - Uploads directly via HTTPS REST (`${SUPABASE_URL}/storage/v1/object/...`) with `SUPABASE_SECRET_KEY` and a `15s` timeout.
  - Auto-creates the public bucket on HTTP `404 Bucket not found`.
  - Refuses local disk fallback when `process.env.VERCEL` is present (avoiding `EROFS`), while keeping optional Cloudinary or local `/public/uploads` fallback for local non-cloud development.
- **Client Timeout Protection (`lib/client-api.ts`):** All ticket/status multipart uploads use `submitFormDataWithTimeout` (`25s` timeout + safe non-JSON `413` / `502` handling) so submit buttons never stall indefinitely.

---

## 5. Environment Variables & Configuration Matrix

Verify these variables inside **Vercel -> Project Settings -> Environment Variables** *(always enter raw values without surrounding double quotes)*:

| Variable | Required | Target Value / Notes |
| :--- | :---: | :--- |
| `DATABASE_URL` | **Yes** | `postgresql://postgres.<ref>:<pass>@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require` |
| `DIRECT_URL` | CLI | `postgresql://postgres:<pass>@db.<ref>.supabase.co:5432/postgres?schema=public&sslmode=require` |
| `SUPABASE_URL` | **Yes** | `https://qayhmbvmjtwsernvwdcx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | `https://qayhmbvmjtwsernvwdcx.supabase.co` |
| `SUPABASE_SECRET_KEY` | **Yes** | Service/secret key used server-side by `lib/storage.ts` to upload to `campusfix-attachments`. Never expose client-side. |
| `SUPABASE_STORAGE_BUCKET` | Optional | Defaults to `campusfix-attachments`. |
| `JWT_SECRET` | **Yes** | Minimum 16 chars (32+ char random string recommended). |
| `APP_VERSION` | **Yes** | Current release tag (e.g., `1.0.0`). |
| `NEXT_PUBLIC_EMERGENCY_PHONE` / `EMERGENCY_PHONE` | Recommended | `+62 21 555-0911 / Extension 911` |
| `CRON_SECRET` | Recommended | Bearer token authenticating scheduled `POST /api/cron/auto-close` requests. |
| `RESEND_API_KEY` *(or `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`)* | Recommended | Enables `CR-01` critical ticket email alerts (`EMAIL_FROM`, `APP_URL`). |

---

## 6. CI/CD Pipeline & Branch Governance

- **Production Auto-Deploy Gate:** Only pushes/merges into `main` trigger production Vercel builds (`vercel.json` -> `bash scripts/vercel-ignore.sh` checks `VERCEL_GIT_COMMIT_REF === "main"`). Feature branches (`bagas`, `auxil`, `darrel`, `steve`, `develop`) are verified by GitHub Actions without deploying to Vercel Production.
- **Pull Request Workflow:** Developers push to personal/feature branches -> open PR targeting `develop` or `main` (`.github/pull_request_template.md`) -> `.github/workflows/ci.yml` executes Prisma generate, TypeScript check, ESLint, Jest tests, and Next build -> `.github/CODEOWNERS` (`@Rangga207`) approves -> merge triggers `.github/workflows/cd.yml` & Vercel deploy.

---

## 7. Operations & Maintenance Runbook

### 7.1 Standard Local & Maintenance Commands
```bash
# Install dependencies & regenerate Prisma Client
npm install
npx prisma generate

# Sync schema changes cleanly
npx prisma db push

# Seed baseline UAT/demo dataset (ONLY on fresh/staging DBs — deletes existing rows!)
npm run prisma:seed

# Quality verification suite
npm test                # Jest (14 suites, 97 tests)
npx tsc --noEmit        # Strict TypeScript check
npm run lint            # Next ESLint
npm run build           # Production webpack build (20 routes)

# Production health & endpoint verification
BASE_URL=https://haris-isapm.vercel.app npm run smoke-test
```

### 7.2 Seeded Reference Accounts (`prisma/seed.ts`)
> [!WARNING]
> On live production deployments with real campus accounts, deactivate or rotate seeded demo credentials (`Password123!`) via `/admin/users`.

| Role | Email | Specialization / Portal |
| :--- | :--- | :--- |
| `ADMIN` | `admin@campusfix.edu` | Dispatcher (`/inbox`) |
| `UNIT_HEAD` | `unithead@campusfix.edu` | Executive Overview (`/dashboard`) |
| `TECHNICIAN` | `tech.electrical@campusfix.edu` | `electrical` (`/jobs`) |
| `TECHNICIAN` | `tech.plumbing@campusfix.edu` | `plumbing` (`/jobs`) |
| `TECHNICIAN` | `tech.hvac@campusfix.edu` | `HVAC` (`/jobs`) |
| `REPORTER` | `reporter1@campusfix.edu` | Student (`/requests`) |
| `REPORTER` | `reporter2@campusfix.edu` | Lecturer (`/requests`) |
| `REPORTER` | `reporter3@campusfix.edu` | Staff (`/requests`) |

### 7.3 KPI Reporting & Audit Exports
- **In-App CSV Export:** Available to `ADMIN` and `UNIT_HEAD` via `GET /api/reports/export` (**Export CSV** button on `/dashboard`).
- **PRD 5.2 SQL Query Export:** Stored in [KPI_SQL_QUERY.sql](./KPI_SQL_QUERY.sql) with verified baseline export [campusfix-kpi-ticket-data.csv](./campusfix-kpi-ticket-data.csv) and sheet instructions in [KPI_EVIDENCE_SUMMARY.md](./KPI_EVIDENCE_SUMMARY.md).

---

## 8. Handover Sign-Off Checklist

- [x] Supabase PostgreSQL schema pushed (`prisma/schema.prisma`) and Transaction Pooler configured.
- [x] Supabase Storage public bucket (`campusfix-attachments`) created and verified (`upload:200 / public_get:200`).
- [x] Full Jest test suite (`14/14` suites, `97` tests), `tsc --noEmit`, `eslint`, and `next build` green.
- [x] Multi-viewport desktop (`1440×900`) and mobile (`390×844`) visual verification completed with `0` horizontal overflow and updated screenshots committed under `docs/screenshots/`.
- [ ] Verify Vercel Production Environment Variables (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `JWT_SECRET`, `RESEND_API_KEY`/`SMTP_*`) match Section 5 after merging final release PR to `main`.
- [ ] Run `BASE_URL=https://haris-isapm.vercel.app npm run smoke-test` post-merge and sign off UAT.
