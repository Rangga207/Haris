# CampusFix Release Notes — v0.1 (Sprint 1)

- **Version**: `v0.1` (`v0.1.0`)
- **Release Date**: `2026-12-07`
- **Task / Ticket Reference**: `[OPS-03] Release notes v0.1`
- **Target Audience**: Project Team & Course Lecturer (Sprint 1 Milestone Review)
- **Target Release Branch**: `main` (via Pull Request from `bagas` / feature branches)

---

## 1. Release Summary

**CampusFix v0.1** delivers the Sprint 1 foundational release of the Campus Facility Complaint and Service Request System. This milestone establishes the core end-to-end complaint intake flow, role-based authentication and access control, admin master data & user management, validated photo evidence uploads, containerized local execution, and automated CI/CD governance restricting production deployments on Vercel strictly to `main`.

---

## 2. New Features (by PRD Story ID)

| Story ID | Epic | Feature Description | Key Artifacts |
| :--- | :--- | :--- | :--- |
| **US-01** | E1 — Accounts & Access | Role-based login/logout (`REPORTER`, `ADMIN`, `TECHNICIAN`, `UNIT_HEAD`), `bcryptjs` password hashing, `jose` JWT `httpOnly` cookie sessions, role home redirects, and server-side RBAC middleware. | `app/api/auth/*`, `lib/auth.ts`, `lib/rbac.ts`, `middleware.ts` |
| **US-02** | E2 — Request Submission | Structured complaint intake form (`/requests/new`) with cascading Building → Room → Category selectors, safety hazard flag (`CRITICAL` priority suggestion), emergency phone notice, and atomic `CF-YYYYMM-NNNN` ticket IDs. | `app/(reporter)/requests/new/page.tsx`, `app/api/tickets/route.ts`, `lib/ticket-no.ts` |
| **US-03** | E2 — Request Submission | Optional photo attachment upload (JPG/PNG up to 5 MB) with client dropzone preview/validation, server-side MIME & magic-byte binary verification, Cloudinary integration with `/public/uploads` local fallback, and ticket detail photo gallery. | `components/ui/file-dropzone.tsx`, `lib/storage.ts`, `components/features/ticket-detail-view.tsx` |
| **US-04** | E6 — Tracking & Notifications | Reporter request list (`/requests`) and detail view (`/requests/[id]`) scoped to the logged-in reporter's own tickets with status filtering. | `app/(reporter)/requests/page.tsx`, `app/(reporter)/requests/[id]/page.tsx` |
| **US-06** | E3 — Triage & Prioritization | Admin ticket inbox (`/inbox`) with filtering (status, priority, category, building, overdue), text search, and overdue badge flagging. | `app/(admin)/inbox/page.tsx`, `app/api/tickets/route.ts`, `lib/overdue.ts` |
| **US-14** | E8 — Administration & Master Data | Full Admin CRUD management for campus buildings, rooms, categories, and user accounts (`/admin/master-data`, `/admin/users`), including duplicate/FK conflict protection (`409`), admin self-lockout prevention, and soft user deactivation (`BR-09`). | `app/api/buildings/*`, `app/api/rooms/*`, `app/api/categories/*`, `app/api/users/*`, `components/features/master-data-manager.tsx`, `components/features/users-manager.tsx` |
| **T-01** | E9 — Quality, DevOps & Ops | Repository branching governance (`CODEOWNERS`, PR template), GitHub Actions CI (`build-and-test`) & `main`-only CD workflows, and Vercel branch-guard enforcement (`vercel.json` + `scripts/vercel-ignore.sh`). | `.github/workflows/ci.yml`, `.github/workflows/cd.yml`, `.github/CODEOWNERS`, `vercel.json`, `scripts/vercel-ignore.sh` |
| **T-02** | E9 — Quality, DevOps & Ops | Docker multi-container setup (`postgres:16-alpine` + Next.js app), automated schema sync entrypoint, seeded demo dataset, and updated setup/CI-CD documentation. | `Dockerfile`, `docker-compose.yml`, `docker-entrypoint.sh`, `README.md`, `docs/CICD_DEPLOYMENT.md` |

> **Note:** Additional Sprint 2 & Sprint 3 workflow capabilities (triage priority override, technician assignment & workload view, technician job lifecycle updates, in-app notifications, duplicate merge, closure/reopen/rating loop, and Unit Head analytics/CSV export) are also present in the repository and will undergo formal UAT and release sign-off in `v0.2` and `v1.0`.

---

## 3. Fixes Included

- **Photo Upload Validation & Security (`US-03` / `NFR-03`)**:
  - Replaced blocking browser `alert()` dialogs in `FileDropzone` (`components/ui/file-dropzone.tsx`) with inline accessible (`role="alert"`) error feedback and clean file-input reset.
  - Added PNG/JPEG magic-byte signature validation (`detectImageFormatFromBytes`, `validateImageBuffer`) and `parseOptionalPhotoUpload()` in `lib/storage.ts` to reject empty files and spoofed non-image payloads.
  - Fixed React Server Component compatibility in `TicketDetailView` (`components/features/ticket-detail-view.tsx`) by replacing `onClick` handlers on attached photos with `<a target="_blank" rel="noopener noreferrer">` links.
- **Serverless & Cron Middleware Compatibility**:
  - Added `"postinstall": "prisma generate"` in `package.json` for reliable cloud builds (Vercel).
  - Exempted `/api/cron` in `middleware.ts` so external/scheduled `CRON_SECRET` Bearer requests reach `/api/cron/auto-close` without hitting login redirects.
- **CI/CD & Branching Alignment**:
  - Updated `.github/workflows/ci.yml` from `[main, master]` to target `main` and `develop` (matching repository branches `auxil`, `bagas`, `darrel`, `develop`, `rangga`, `steve`) and eliminated workflow duplication via `workflow_call`.

---

## 4. Known Issues & Deferred Scope

1. **SLA Auto-Escalation (`US-19` / `FR-24`)**: Overdue flagging is active, and `SlaPolicy` records are seeded, but automatic priority escalation (+1 tier when overdue) is deferred to a later release.
2. **Email Notifications (`US-22`, `US-24` / `FR-26` / `CR-01`)**: In-app notifications are active; SMTP/Resend email alerts for Critical tickets and status changes are scheduled for `v0.2` (`CR-01`).
3. **Could-Have Backlog (`US-25`, `US-26`, `US-28`)**: QR code building pre-fill (`?buildingId=`), standalone ticket comment threads, and installable PWA manifest/service worker are not included in `v0.1`.
4. **Manual Unregistered Reporter Fields (`US-16`)**: `POST /api/tickets` currently requires a valid `User` `reporterId` foreign key rather than storing unregistered walk-in/phone reporter contact fields directly on `Ticket`.
5. **Cloud Configuration Prerequisites**: Production deployment requires configuring GitHub Branch Protection on `main`, running `prisma db push` & `prisma:seed` against Supabase, setting Cloudinary credentials for persistent serverless uploads, and enabling Vercel System Environment Variables (`VERCEL_GIT_COMMIT_REF`).

---

## 5. Change Requests Included

- **None** included in `v0.1` (Sprint 1 baseline release).
- `CR-01` (Email notifications for status changes and Critical alerts) is planned for Week 13 / Sprint 2 (`v0.2`).

---

## 6. Deployment Notes

### Option A — Local / Docker Run
```bash
cp .env.example .env
docker compose up --build -d
docker compose exec app npm run prisma:seed
```
- Access app at `http://localhost:3000` and verify health at `GET http://localhost:3000/api/health`.

### Option B — Free-Tier Cloud Deployment (Vercel + Supabase + Cloudinary)
1. **Database (Supabase)**: Run `npx prisma db push` and `npm run prisma:seed` using the Supabase **Session Pooler (port `5432`)**.
2. **Vercel Production Env Vars**:
   - `DATABASE_URL`: Supabase **Transaction Pooler (port `6543`, `?pgbouncer=true`)**
   - `JWT_SECRET`: Random 32+ character secret
   - `APP_VERSION`: `0.1.0` (or `1.0.0`)
   - `EMERGENCY_PHONE` / `NEXT_PUBLIC_EMERGENCY_PHONE`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `CRON_SECRET`
3. **Post-Deploy Smoke Test Checklist**:
   - `GET /api/health` returns `200 OK` with `"database": "connected"`
   - `POST /api/auth/login` succeeds for demo/admin account (`admin@campusfix.edu`)
   - `POST /api/tickets` creates a ticket (with and without photo) and `/admin/master-data` & `/admin/users` load with `200 OK`

*(Full step-by-step instructions live in [docs/CICD_DEPLOYMENT.md](CICD_DEPLOYMENT.md).)*

---

## 7. Rollback Reference (PRD Section 19.4)

- **Rollback Baseline Commit (`main`)**: `e20575e` (commit prior to merging Sprint 1 `US-14` / `US-03` / `v0.1` release updates; update with the exact git tag `v0.1.0` once tagged on `main`).
- **Rollback Triggers**: Failed `/api/health` smoke test, broken authentication or ticket submission, data corruption, or a Sev 1 / Sev 2 defect discovered within the first hour of deployment.
- **Rollback Procedure** (Target recovery time: **< 30 minutes**; Owner: **DevOps / Release Coordinator** with Product Owner approval):
  1. **Application Rollback**: In Vercel Dashboard (**Deployments**), select the previous stable production deployment and click **Instant Rollback**, or revert the release merge commit on `main` via Pull Request (`git revert <merge-commit-sha>`).
  2. **Database Rollback**: If a schema change caused issues, restore the pre-deploy Supabase/PostgreSQL backup or revert schema changes.
  3. **Post-Rollback Verification**: Re-verify `GET /api/health`, login, and ticket submission; notify stakeholders and log an incident ticket with RCA/CAPA.

---

## 8. Verification & Quality Evidence Summary (`v0.1`)

- **Typecheck (`npx tsc --noEmit`)**: Passed (0 errors)
- **Lint (`npm run lint`)**: Passed (No ESLint warnings or errors)
- **Unit Tests (`npm test`)**: **11 test suites passed, 76 tests passed** (covering auth, RBAC, priority/SLA, ticket state machine, ticket numbering, overdue logic, CSV export, closure service, US-14 master data/user validation, and US-03 photo validation)
- **Production Build (`npx prisma generate && npm run build`)**: Passed (all App Router pages and API endpoints compiled)
- **Live End-to-End API Verification (`http://localhost:3000`)**:
  - Verified `US-14` Admin CRUD (`401`, `403`, `201`, `200`, `409` conflict guard, and `BR-09` deactivated login rejection `403`)
  - Verified `US-03` Photo Upload (`201` with valid PNG + `200` file serve & detail render, `201` without photo, and `400` rejections for PDF, spoofed MIME magic bytes, and `> 5 MB` payload)
