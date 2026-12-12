# CampusFix 🛠️
> **Campus Facility Complaint & Service Request System**  
> Production-quality facility management portal for university campuses.

**FINAL REPO LINK:** TODO

CampusFix replaces unstructured WhatsApp and verbal facility reports with a unified, role-scoped maintenance workflow (`CF-YYYYMM-NNNN` ticket tracking, SLA-based prioritization, technician dispatch & workload balancing, optional SMTP email notifications, closure verification, and executive analytics).

---

## 📑 Table of Contents

- [Tech Stack & Architecture](#-tech-stack--architecture)
- [Screenshots (Placeholders)](#-screenshots-placeholders)
- [Quick Start](#-quick-start)
  - [Docker Compose (Full Stack)](#option-1-docker-compose-full-stack--easiest)
  - [Local Development (Hybrid & Native)](#option-2-hybrid-postgresql-in-docker-nextjs-on-host--best-for-dev)
- [User Roles & Demo Accounts](#-user-roles--demo-accounts)
- [Testing, Linting & CI Commands](#-testing-linting--ci-commands)
- [Email Notifications (Optional SMTP)](#-email-notifications-optional-smtp)
- [Documentation Index (`docs/`)](#-documentation-index-docs)

---

## 🏗️ Tech Stack & Architecture

- **Framework**: Next.js 14 (App Router, TypeScript strict mode, Server Components + Route Handlers)
- **Database & ORM**: PostgreSQL 16 with Prisma ORM (`prisma/schema.prisma`, transactional numbering)
- **Authentication & RBAC**: Custom email/password (`bcryptjs`) + HS256 JWT (`jose`) stored in `httpOnly` `SameSite=lax` cookies, enforced in `middleware.ts` & `lib/rbac.ts`
- **Validation & Storage**: Zod (`lib/validators.ts`), Cloudinary with local `/public/uploads` fallback (`lib/storage.ts`)
- **Email Alerts**: Optional Nodemailer SMTP reporter notifications (`lib/email.ts`)
- **QA & CI**: Jest unit + Supertest integration tests, ESLint, Prettier, Postman/Newman, GitHub Actions

```text
├── app/
│   ├── (auth)/login/              # Public sign-in screen + quick-fill demo buttons
│   ├── (reporter)/requests/       # Reporter portal (list, submit, detail, confirm/reopen)
│   ├── (admin)/inbox|tickets|admin/ # Dispatcher inbox, create-on-behalf, master data, users, workload
│   ├── (technician)/jobs/         # Technician job queue & work update panel
│   ├── (head)/dashboard/          # Unit Head / Admin executive analytics & CSV export
│   ├── (common)/notifications/    # In-app notifications center
│   └── api/                       # REST Route Handlers (auth, tickets, technicians, dashboard, cron, health)
├── components/
│   ├── layout/                    # AppShell, role-scoped Sidebar, TopBar with live unread bell
│   ├── ui/                        # Design system primitives (Button, Card, Chips, FileDropzone, etc.)
│   └── features/                  # TriagePanel, TechnicianActionPanel, WorkloadView, Timeline, Charts
├── lib/                           # Business logic (auth, rbac, ticket-state, ticket-service, closure-service, workload, email)
├── prisma/                        # PostgreSQL schema & demo seed script
├── tests/                         # Unit tests (tests/unit/) & Supertest API integration tests (tests/integration/)
├── postman/                       # CampusFix.postman_collection.json (Newman-ready)
└── docs/                          # API Contract, User Manual, Handover, Demo Script, Evidence & Contribution Data
```

---

## 📸 Screenshots (Placeholders)

| View | Role | Screenshot |
| :--- | :--- | :--- |
| **Login & Role Quick-Fill** | Public | `TODO: docs/screenshots/01-login.png` |
| **New Complaint & Safety Hazard Toggle** | Reporter | `TODO: docs/screenshots/02-new-request.png` |
| **Ticket Inbox & Triage Panel** | Admin | `TODO: docs/screenshots/03-admin-inbox-triage.png` |
| **Technician Workload Overview (`/admin/workload`)** | Admin / Unit Head | `TODO: docs/screenshots/04-tech-workload.png` |
| **Technician Job Workspace (`/jobs/[id]`)** | Technician | `TODO: docs/screenshots/05-technician-job.png` |
| **Executive Dashboard & Unresolved Queue** | Unit Head | `TODO: docs/screenshots/06-unit-head-dashboard.png` |

---

## 🚀 Quick Start

### Option 1: Docker Compose (Full Stack — Easiest)
Runs Next.js + PostgreSQL 16 in containers with automated schema sync (`docker-entrypoint.sh`):

```bash
# 1. Start app & database containers
docker compose up --build -d

# 2. Seed buildings, rooms, categories, demo users, and 25 sample tickets
docker compose exec app npm run prisma:seed

# 3. Verify health check
curl -i http://localhost:3000/api/health
```
Open [http://localhost:3000](http://localhost:3000). To stop: `docker compose down` (add `-v` to reset database volume).

### Option 2: Hybrid (PostgreSQL in Docker, Next.js on Host — Best for Dev)
```bash
cp .env.example .env
docker compose up -d postgres
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Option 3: Full Local Setup (Native PostgreSQL)
1. Ensure local PostgreSQL 16 is running and create database `campusfix` (`createdb campusfix`).
2. Copy `.env.example` to `.env` and update `DATABASE_URL` and `JWT_SECRET`.
3. Run `npm install && npx prisma generate && npx prisma db push && npm run prisma:seed && npm run dev`.

---

## 🔑 User Roles & Demo Accounts

All seeded demo accounts use the password: **`Password123!`** *(dev/staging only — see [`docs/HANDOVER.md`](file:///Users/rangga/Documents/Haris/docs/HANDOVER.md) before production deployment)*.

| Role | Email | Default Home | Scope |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@campusfix.edu` | `/inbox` | Triage, assign technicians, create-on-behalf, master data, users, workload |
| **UNIT_HEAD** | `unithead@campusfix.edu` | `/dashboard` | KPI analytics, workload view, CSV export, read-only ticket inbox |
| **TECHNICIAN** | `tech.electrical@campusfix.edu` *(also `.plumbing`, `.hvac`)* | `/jobs` | View and update own assigned jobs only |
| **REPORTER** | `reporter1@campusfix.edu` *(also `reporter2`, `reporter3`)* | `/requests` | Submit complaints, track own tickets, confirm/reopen, rate service |

---

## 🧪 Testing, Linting & CI Commands

```bash
# TypeScript strict check
npx tsc --noEmit

# ESLint check
npm run lint

# Unit tests & branch coverage report
npm test
npm run test:coverage

# Live API integration tests (Supertest against running server + seeded Postgres)
API_BASE_URL=http://localhost:3000 npm run test:integration

# Postman / Newman API regression run
npx --yes newman run postman/CampusFix.postman_collection.json --env-var baseUrl=http://localhost:3000

# Production build
npm run build
```

GitHub Actions CI (`.github/workflows/ci.yml`) runs `npm ci`, `prisma generate`, `prisma db push`, `tsc --noEmit`, `lint`, `test`, `build`, `prisma:seed`, live `test:integration`, and `newman` against an ephemeral `postgres:16-alpine` service.

---

## 📧 Email Notifications (Optional SMTP)

CampusFix sends optional plain-text email updates to reporters via Nodemailer (`lib/email.ts`) on `ASSIGNED`, `IN_PROGRESS`, `ON_HOLD`, `NEEDS_INFO`, `RESOLVED`, and `REJECTED` transitions:
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, and `APP_BASE_URL` in `.env` (see `.env.example`).
- If `SMTP_HOST` is omitted, CampusFix logs `"email disabled"` and skips email delivery without blocking any ticket workflow.

---

## 📚 Documentation Index (`docs/`)

| Document | Description |
| :--- | :--- |
| [`docs/API_CONTRACT.md`](file:///Users/rangga/Documents/Haris/docs/API_CONTRACT.md) | Endpoint specifications, payload schemas, RBAC rules, and status codes |
| [`docs/USER_MANUAL.md`](file:///Users/rangga/Documents/Haris/docs/USER_MANUAL.md) | Operational guide per campus role |
| [`docs/DEMO_SCRIPT.md`](file:///Users/rangga/Documents/Haris/docs/DEMO_SCRIPT.md) | Step-by-step live walkthrough script across all 4 roles |
| [`docs/HANDOVER.md`](file:///Users/rangga/Documents/Haris/docs/HANDOVER.md) | Environment & secret inventory, rotation procedures, backup/restore, risk register |
| [`docs/CICD_DEPLOYMENT.md`](file:///Users/rangga/Documents/Haris/docs/CICD_DEPLOYMENT.md) | CI/CD deployment pipeline notes |
| [`docs/RELEASE_NOTES_v0.1.md`](file:///Users/rangga/Documents/Haris/docs/RELEASE_NOTES_v0.1.md) | Release summary notes |
| [`docs/evidence/sprint-2.md`](file:///Users/rangga/Documents/Haris/docs/evidence/sprint-2.md) | Sprint 2 QA & PR evidence template |
| [`docs/evidence/sprint-3.md`](file:///Users/rangga/Documents/Haris/docs/evidence/sprint-3.md) | Sprint 3 QA, security scan, & PR evidence template |
| [`docs/contribution-data.md`](file:///Users/rangga/Documents/Haris/docs/contribution-data.md) | Factual git contribution data appendix |
| [`postman/CampusFix.postman_collection.json`](file:///Users/rangga/Documents/Haris/postman/CampusFix.postman_collection.json) | Automated Postman/Newman API collection |
