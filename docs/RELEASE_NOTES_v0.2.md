# CampusFix Release Notes — v0.2 (Sprint 2 / UAT Build)

- **Version**: `v0.2` (`v0.2.0`)
- **Release Date**: `2026-12-14`
- **Task / Ticket Reference**: `[OPS-06] Release Notes v0.2`
- **Target Audience**: Client UAT Participants, Facilities Unit Stakeholders, & Course Lecturer (Sprint 2 Milestone)
- **Live Production / UAT URL**: `https://haris-isapm.vercel.app`
- **Target Release Branch**: `main` (via Pull Request from `bagas` / feature branches with DevOps approval)

---

## 1. Release Summary

**CampusFix v0.2** delivers the Sprint 2 **UAT build** of the Campus Facility Complaint and Service Request System, building upon the Sprint 1 baseline (`v0.1`). This release operationalizes the full mid-ticket execution workflow: immutable status timelines, Admin priority triage with matrix justification, technician assignment and workload visibility, mobile-ready technician job updates and field notes, in-app notifications, staff-assisted multi-channel ticket intake, automated test/Postman verification, initial cloud production deployment (`Vercel + Supabase`), and a formal production deployment checklist.

---

## 2. New Features & Enhancements (by PRD Story / Task ID)

| Story / Task ID | Epic | Feature Description | Key Artifacts |
| :--- | :--- | :--- | :--- |
| **US-05** | E6 — Tracking & Notifications | Ticket detail page and immutable, append-only status & activity timeline showing actor, role, status transition, notes, and timestamp. | `components/features/ticket-detail-view.tsx`, `components/features/timeline.tsx`, `app/api/tickets/[id]/route.ts`, `app/api/tickets/[id]/history/route.ts` |
| **US-07** | E3 — Triage & Prioritization | Admin triage workflow (`TRIAGED` / `NEEDS_INFO` / `REJECTED`) and priority confirmation/override with mandatory justification reason when departing from category/hazard suggestion. | `components/features/triage-panel.tsx`, `app/api/tickets/[id]/priority/route.ts`, `lib/priority.ts`, `lib/ticket-service.ts` |
| **US-08** | E4 — Assignment & Dispatch | Admin technician assignment with mandatory technician + target completion date, reassignment audit logging (`TicketAssignment`), and automatic technician/reporter notifications. | `app/api/tickets/[id]/assign/route.ts`, `app/api/technicians/route.ts`, `lib/ticket-service.ts` |
| **US-09** | E5 — Technician Execution | Role-scoped technician job queue (`/jobs`) listing only tickets assigned to the logged-in technician, sorted by priority then earliest due date, with status filters and overdue highlighting. | `app/(technician)/jobs/page.tsx`, `lib/overdue.ts` |
| **US-10** | E5 — Technician Execution | Mobile-friendly technician workspace (`/jobs/[id]`) supporting `Start Work` (`ASSIGNED -> IN_PROGRESS`) and `Resume Work` (`ON_HOLD -> IN_PROGRESS`) with optional notes, interim progress notes (`POST /api/tickets/[id]/history`), `Put On Hold` with mandatory reason (`TC-013`), `Resolve Ticket` with mandatory completion notes + optional `AFTER` photo (`TC-012`), and strict invalid-transition rejection (`TC-014`). | `app/(technician)/jobs/[id]/page.tsx`, `components/features/technician-action-panel.tsx`, `app/api/tickets/[id]/status/route.ts`, `app/api/tickets/[id]/history/route.ts`, `lib/ticket-state.ts`, `lib/ticket-service.ts` |
| **US-12** | E6 — Tracking & Notifications | In-app notifications generated automatically on assignment, priority changes, status updates, and technician progress notes, with unread tracking and ticket deep-links. | `app/(common)/notifications/page.tsx`, `app/api/notifications/route.ts`, `app/api/notifications/[id]/read/route.ts`, `app/api/notifications/read-all/route.ts` |
| **US-16** | E2 — Request Submission | Staff-assisted complaint entry (`/tickets/new`) allowing Admin/staff to log verbal, `WALK_IN`, `WHATSAPP`, and `PHONE` complaints on behalf of reporters while recording `createdById` and intake channel. | `app/(admin)/tickets/new/page.tsx`, `app/api/tickets/route.ts` |
| **T-03** | E9 — Quality, DevOps & Ops | Expanded automated Jest unit suite (**11 suites, 82 tests**), TypeScript check, ESLint rules, and updated Postman API validation collection (`US-03`, `US-10`, `US-14`). | `tests/unit/*`, `postman/CampusFix.postman_collection.json`, `docs/API_CONTRACT.md` |
| **T-04a / OPS-02** | E9 — Quality, DevOps & Ops | Initial cloud production deployment on Vercel (`https://haris-isapm.vercel.app`) backed by Supabase PostgreSQL, `/health` & `/api/health` (`TC-020`), and automated post-deploy smoke test script (`npm run smoke-test`). | `app/health/route.ts`, `app/api/health/route.ts`, `scripts/smoke-test.mjs`, `.github/workflows/cd.yml`, `vercel.json` |
| **OPS-04** | E9 — Quality, DevOps & Ops | Formal production Deployment Checklist & Rollback Runbook drafted from PRD Sections 19.3–19.6 for auditable release sign-off. | `docs/DEPLOYMENT_CHECKLIST.md` |

---

## 3. Fixes Included

- **Production Database Connectivity & Vercel Runtime Compatibility (`f5467c5`)**:
  - Updated Supabase environment configuration guidelines (`.env.example`, `lib/env.ts`) to use the IPv4-compatible **Supabase Transaction Pooler** (`aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require`) instead of the IPv6-only direct host (`db.*.supabase.co:5432`) that caused `P1001` `500` login failures in Vercel Serverless Functions.
  - Added `"rhel-openssl-3.0.x"` to `binaryTargets` in `prisma/schema.prisma` to guarantee Prisma Query Engine binary compatibility on Vercel serverless runtime.
- **Technician Status & Progress Notes Hardening (`US-10` — `f9f862a`)**:
  - Added `addTicketProgressNote` (`POST /api/tickets/[id]/history`) so technicians can append work notes during `IN_PROGRESS` without altering ticket status, while keeping `POST /api/tickets/[id]/status` strictly enforced against invalid transitions (`TC-014`).
  - Updated `TechnicianActionPanel` (`components/features/technician-action-panel.tsx`) to support optional Start/Resume work notes, reset `isLoading` reliably in `finally`, display inline error alerts (`role="alert"`), and wrap action buttons cleanly on mobile viewports.
  - Improved HTTP status mapping in `POST /api/tickets/[id]/status` (`404` missing ticket, `403` non-assignee technician/unauthorized role, `409` invalid/terminal transition, `400` invalid JSON or missing required notes/reason).
- **Jira Defect Log Cross-Reference**:
  - *(Add any team-specific Jira Defect IDs resolved during Sprint 2 QA, e.g., `DEF-01`, `DEF-02`, before uploading to Drive.)*

---

## 4. Known Issues & Deferred Scope

1. **Email Notifications (`CR-01` — `US-22`, `US-24` / `FR-26`)**: In-app notifications (`US-12`) are active, while external SMTP/Resend email notifications for Critical alerts and status changes are scheduled for `v1.0` (Sprint 3) pending SMTP service credentials.
2. **Production Photo Storage Env Dependency (`US-03`, `US-10`)**: Persistent production uploads require setting `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in Vercel Environment Variables (the local `/public/uploads` disk fallback is ephemeral on serverless deployments).
3. **Manual Unregistered Reporter Fields (`US-16`)**: Staff-assisted ticket intake links to a registered `User` (`reporterId` foreign key) rather than free-text unregistered guest contact columns.
4. **Sprint 3 Scope Items**: Reporter confirmation/reopen UAT sign-off hardening (`US-11`), Unit Head dashboard UAT sign-off & SLA escalation (`US-13`, `US-19`), full uptime alerting & incident simulation (`T-04`, `T-05`), and Could-Have items (`US-25`, `US-26`, `US-28`).

---

## 5. Change Requests Included

- **`CR-01` (Week 13 — Email Notifications for Status Changes & Critical Alerts)**:
  - Logged and impact-assessed in Sprint 2 per PRD Section 18.5.
  - **Release Status in `v0.2`**: **Deferred to `v1.0` (Sprint 3)** (per PRD Section 18.5 Option A schedule assessment, awaiting email provider credentials).

---

## 6. Deployment Notes

1. **Pre-Deployment Gate**: Follow all Pre-Deploy, Database Backup, and Environment Variable checks in [docs/DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) (Sections 2–4).
2. **Vercel Production Environment Variables**:
   - `DATABASE_URL`: Supabase Transaction Pooler URI (`port 6543`, `?pgbouncer=true&sslmode=require`) — entered **without quotes** in Vercel UI.
   - `JWT_SECRET`: Random 32+ character secret (entered **without quotes**).
   - `APP_VERSION`: `0.2.0` (or `1.0.0`).
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: required for production photo uploads.
3. **Database Sync**:
   ```bash
   npx prisma generate
   npx prisma db push --skip-generate
   npm run prisma:seed   # only on fresh/staging DBs; do not overwrite live UAT data
   ```
4. **Post-Deploy Smoke Test**:
   ```bash
   BASE_URL=https://haris-isapm.vercel.app npm run smoke-test
   ```
   Confirm `GET /health` and `GET /api/health` return `200 OK` with `"status": "ok"` and `"database": "connected"`.

---

## 7. Rollback Reference (PRD Section 19.4)

- **Rollback Baseline (`v0.1` / Pre-`v0.2` `main`)**: `e20575e` (or previous `Ready` Vercel production deployment ID recorded before merging `v0.2`).
- **Rollback Triggers**: Failed smoke test (`/health`, login, ticket create/view), authorization regression, data corruption, or any **Sev 1 / Sev 2** defect found within 1 hour of release.
- **Rollback Procedure** (Target recovery time: **< 30 minutes**; Decision Owner: **DevOps / Release Coordinator** with **Product Owner approval**):
  1. **Application**: Trigger **Instant Rollback** in Vercel **Deployments** to the prior stable deployment, or merge a `git revert <v0.2-merge-sha>` Pull Request into `main`.
  2. **Database**: Restore the pre-deploy Supabase backup/snapshot taken prior to deployment if schema/data changes are affected.
  3. **Verify & Log**: Re-run `BASE_URL=https://haris-isapm.vercel.app npm run smoke-test -- --health-only`, notify UAT stakeholders, and open an incident ticket with RCA & CAPA.

---

## 8. Verification & Quality Evidence Summary (`v0.2`)

- **Unit Tests (`npm test`)**: **11 test suites passed, 82 tests passed** (`0` failures), including auth, RBAC, priority matrix, storage magic-byte validation, overdue flagging, ticket numbering, CSV export, closure service, master-data validation, state transitions, and `[US-10]` technician status & progress-note flows.
- **Typecheck (`npx tsc --noEmit`)**: Passed (`0` errors).
- **Lint (`npm run lint`)**: Passed (`No ESLint warnings or errors`).
- **Production Build (`npm run build`)**: Passed (`0` errors; 18/18 App Router pages + all API routes compiled).
- **End-to-End `[US-10]` & Supabase Verification (`next start -p 3001`)**:
  - Verified `POST /api/auth/login` (`ADMIN` & `UNIT_HEAD`), `GET /health`, `GET /api/health`, `TC-014` (`ASSIGNED -> CLOSED` rejected `409`), Start Work (`200`), Add Progress Note (`201`), `TC-013` (empty `ON_HOLD` reason blocked `400`, valid reason `200`), Resume Work (`200`, `holdReason` cleared), and `TC-012` (`RESOLVED` with notes + `AFTER` PNG attachment saved and 8 timeline entries recorded).
