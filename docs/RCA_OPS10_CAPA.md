# [OPS-10] Root Cause Analysis (5 Whys) & CAPA Plan

- **Document ID:** `OPS-10`
- **System:** CampusFix (`https://haris-isapm.vercel.app`)
- **Prepared By:** Bagas Pratama Junianika (DevOps / Full-Stack Engineer)
- **Reviewers:** `@Rangga207` (Release Maintainer / Code Owner), Facilities Unit Stakeholders
- **Date Compiled:** `2026-12-15`
- **Scope:** Post-deployment & pre-production hardening incidents recorded during Sprint 2 (`v0.2`) cloud rollout through `v1.0` handover readiness.

---

## Executive Summary

During cloud deployment (`Vercel + Supabase`) and pre-handover end-to-end verification of CampusFix, three operational incidents (`INC-001` through `INC-003`) and one mobile UI overlap defect (`INC-004`) were identified, triaged, and resolved:

| Incident ID | Severity | Area | Summary | Current Status |
| :--- | :---: | :--- | :--- | :--- |
| **`INC-001`** | **SEV-1** | Authentication / Database | Production `POST /api/auth/login` failed with HTTP `500` (`Can't reach database server` & invalid URL protocol error). | **Resolved** (`f5467c5` + `DEPLOYMENT_CHECKLIST.md`) |
| **`INC-002`** | **SEV-2** | Photo Attachments / Storage | Image uploads failed/did not persist in serverless production because `/public/uploads` is read-only/ephemeral and no Supabase bucket was wired or created. | **Resolved** (`lib/storage.ts` + live `campusfix-attachments` bucket) |
| **`INC-003`** | **SEV-2** | Technician Execution (`US-10`) | Hold / Resolve action buttons stayed spinning or left unclear UI feedback due to un-timeouted fetches, non-JSON 413/502 error crashes, and stale SSR route caching. | **Resolved** (`f9f862a` + `lib/client-api.ts` + `force-dynamic` + `revalidatePath`) |
| **`INC-004`** | **SEV-3** | Mobile Responsive UI | Login confirmation toast overlapped the docked bottom navigation bar on `390×844` mobile viewports. | **Resolved** (`components/ui/toast.tsx`) |

---

## Incident #1 (`INC-001` — SEV-1): Production Login `HTTP 500` Outage on Vercel

- **Detected:** `2026-12-12 15:17 UTC` (Vercel Deployment `dpl_8nHevNP1FrgKfSiW6P3GfMGy84X6`, Request ID `xkvzp-1797088655665-f3eab063b03e`)
- **Impact:** All users attempting to sign in via `https://haris-isapm.vercel.app/login` received `"An unexpected error occurred during login."` (`HTTP 500`).
- **Observed Errors:**
  1. `PrismaClientInitializationError: Can't reach database server at db.qayhmbvmjtwsernvwdcx.supabase.co:5432`
  2. Subsequent retry error after reconfiguring variable: `error: Error validating datasource db: the URL must start with the protocol postgresql:// or postgres://`.

### 5 Whys Analysis (`INC-001`)
1. **Why did login return `HTTP 500`?**  
   Because `prisma.user.findUnique()` in `POST /api/auth/login` threw `PrismaClientInitializationError` on cold start.
2. **Why could Prisma not reach `db.qayhmbvmjtwsernvwdcx.supabase.co:5432`?**  
   Because Vercel Serverless Functions run on an IPv4 network stack, whereas Supabase direct connection hosts (`db.<ref>.supabase.co:5432`) resolve to IPv6-only addresses unless the paid IPv4 add-on is enabled.
3. **Why was the direct `:5432` URI used instead of the IPv4 Transaction Pooler (`:6543`)?**  
   Because initial `.env.example` documentation provided only a standard `:5432` connection template without distinguishing serverless runtime `DATABASE_URL` (`:6543?pgbouncer=true`) from CLI `DIRECT_URL` (`:5432`).
4. **Why did the first manual correction trigger `the URL must start with the protocol postgresql://`?**  
   Because the `.env` string was pasted **with surrounding double quotes (`"postgresql://..."`)** into Vercel's Environment Variables UI, causing the raw runtime string to start with `"` rather than `postgresql://`.
5. **Why was neither issue caught before users tested production login?**  
   Because post-deployment verification checked static build compilation (`next build`) rather than an automated runtime smoke test against `GET /api/health` (`db.$queryRaw SELECT 1`) and `POST /api/auth/login`.

---

## Incident #2 (`INC-002` — SEV-2): Image Upload Failure in Serverless Production & Unprovisioned Storage Bucket

- **Detected:** Pre-handover production readiness audit (`2026-12-15`)
- **Impact:** Submitting a complaint (`POST /api/tickets`) or resolving a job (`POST /api/tickets/[id]/status`) with an optional JPG/PNG photo failed or wrote ephemeral files to `/public/uploads` when Cloudinary credentials were empty, and Supabase project `qayhmbvmjtwsernvwdcx` had `0` storage buckets (`[]`).

### 5 Whys Analysis (`INC-002`)
1. **Why did photo uploads fail or disappear in Vercel production?**  
   Because `lib/storage.ts` fell back to writing files into local disk (`public/uploads`), which is read-only (`EROFS`) and non-persistent inside Vercel Serverless Functions.
2. **Why did it fall back to local disk even though Supabase credentials were configured?**  
   Because `lib/storage.ts` only integrated Cloudinary SDK and did not implement Supabase Storage REST or SDK uploads.
3. **Why did Supabase Storage also require provisioning steps?**  
   Because the target bucket (`campusfix-attachments`) did not exist yet on Supabase (`GET /storage/v1/bucket` returned `[]`).
4. **Why did this survive earlier `US-03` tests?**  
   Because unit tests verified magic-byte buffer validation (`PNG`/`JPG` headers and `5 MB` cap) offline, and manual local testing succeeded using the local filesystem fallback (`public/uploads`).
5. **Why was cloud storage not verified as part of deployment gates?**  
   Because `OPS-04` treated Cloudinary credentials as optional without providing a first-party Supabase bucket integration and automated upload test.

---

## Incident #3 (`INC-003` — SEV-2): Technician Hold / Resolve Action Button Stuck Loading & Unclear Post-Submit Process

- **Detected:** Reported during Technician field testing on `/jobs/[id]` (`2026-12-15`)
- **Impact:** Technicians clicking **Confirm Hold** or **Resolve** experienced buttons seeming stuck in loading or leaving no clear confirmation / updated action state after completion.

### 5 Whys Analysis (`INC-003`)
1. **Why did the Hold / Resolve buttons appear stuck loading or leave an unclear state?**  
   Either long-running network/upload requests waited indefinitely without a timeout, or `POST /api/tickets/[id]/status` succeeded while the panel still displayed pre-transition buttons (`IN_PROGRESS`) during un-invalidated Server Component refresh without a confirmation message.
2. **Why could the request hang or fail silently on errors?**  
   Because `TechnicianActionPanel` called raw `fetch()` without an `AbortController` timeout and called `await res.json()` directly—crashing or obscuring errors if an upstream proxy/serverless limit returned non-JSON (`HTTP 413` / `502`).
3. **Why did the UI still look unchanged after a successful status transition?**  
   Because `TechnicianActionPanel` read `status` strictly from SSR props (`status`) rather than updating local `activeStatus` immediately from `data.ticket.status`, `app/(technician)/jobs/[id]/page.tsx` lacked `export const dynamic = "force-dynamic"`, and API routes did not invoke `revalidatePath(...)`.
4. **Why were there no status/step indicators during or after the action?**  
   Because feedback relied solely on an ephemeral toast alert rather than a live action step indicator (`"Uploading after-photo..."`) and an inline Result Confirmation Banner (`"Job placed On Hold"` / `"Back to My Jobs →"`).
5. **Why was this latency amplified during status transitions?**  
   Because `dispatchTicketNotifications` in `lib/notifications.ts` inserted notifications via sequential single-row queries instead of batch `createMany`, and Resolve photo uploads tried local filesystem writes on serverless.

---

## Incident #4 (`INC-004` — SEV-3): Mobile Toast Notification Overlap Over Docked Bottom Navigation

- **Detected:** Captured during Playwright multi-viewport screenshot audit (`docs/screenshots/12-reporter-mobile-bottomnav.png`, `390×844`, `2026-12-15`)
- **Impact:** Login welcome toast positioned at `bottom-4 right-4` temporarily covered the mobile docked bottom navigation bar (`bottom-0`).

### 5 Whys Summary (`INC-004`)
1. **Why did the toast cover the bottom navigation on phones?** Because `ToastProvider` used `bottom-4` on all viewports while mobile navigation moved from a top drawer to a `60px+` fixed bottom tab bar (`md:hidden fixed bottom-0`).
2. **Root Fix:** Adjusted `components/ui/toast.tsx` container classes to `bottom-20 md:bottom-5 right-4` so mobile toasts float cleanly above the bottom bar.

---

## CAPA Plan (Corrective & Preventive Actions)

| CAPA ID | Linked Incident | Action Type | Action Description | Owner | Target Date | Status | Verification Evidence |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **CAPA-01** | `INC-001` | **Corrective** | Switch Vercel production `DATABASE_URL` to Supabase Transaction Pooler (`port 6543`, `?pgbouncer=true&sslmode=require`) with unquoted value and `"rhel-openssl-3.0.x"` Prisma binary target. | Bagas Pratama Junianika | `2026-12-12` | **Done** | Commit `f5467c5`; Supabase pooler verified via `npm run build` & `npx prisma db push`; live KPI query read `25/26` rows. |
| **CAPA-02** | `INC-001` | **Preventive** | Document unquoted Vercel Env Var warning + mandatory `:6543` vs `:5432` separation in `.env.example`, `DEPLOYMENT_CHECKLIST.md`, and `TECHNICAL_HANDOVER.md`. | Bagas Pratama Junianika | `2026-12-15` | **Done** | `docs/DEPLOYMENT_CHECKLIST.md` (`PRE/ENV` caution callout) & `docs/TECHNICAL_HANDOVER.md` Section 5. |
| **CAPA-03** | `INC-001` | **Preventive** | Enforce post-deploy automated verification of `/health`, `/api/health`, and login smoke test (`npm run smoke-test`) on every production merge to `main`. | `@Rangga207` / DevOps | `2026-12-16` | **Active** | `scripts/smoke-test.mjs`, `.github/workflows/cd.yml`. Re-verify after next `main` merge. |
| **CAPA-04** | `INC-002` | **Corrective** | Implement native Supabase Storage bucket upload (`lib/storage.ts` -> `uploadToSupabaseBucket`) with `15s` timeout, public bucket auto-creation on 404, and disable disk fallback on Vercel (`process.env.VERCEL`). | Bagas Pratama Junianika | `2026-12-15` | **Done** | `campusfix-attachments` bucket created on Supabase; live `curl` probe `upload:200 / public_get:200 / cleanup_del:200`; `tests/unit/storage.test.ts` passed. |
| **CAPA-05** | `INC-002` | **Preventive** | Enforce `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `SUPABASE_STORAGE_BUCKET` audit check before promoting releases to production. | Backend / DevOps | `2026-12-16` | **Scheduled** | Verify keys in Vercel Environment Variables dashboard (`Production` scope). |
| **CAPA-06** | `INC-003` | **Corrective** | Add `submitFormDataWithTimeout` & `apiRequest` (`25s` `AbortController` + safe `413`/`502` parsing), local `activeStatus` state sync, live step banner, inline completion banner, `force-dynamic`, `revalidatePath`, and `createMany` notifications. | Bagas Pratama Junianika | `2026-12-15` | **Done** | `lib/client-api.ts`, `components/features/technician-action-panel.tsx`, `app/api/tickets/[id]/status/route.ts`, `tests/unit/ticket-status-route.test.ts` passed. |
| **CAPA-07** | `INC-003` | **Preventive** | Include interactive Hold/Resolve transition regression checks (both with and without `AFTER` photos) in every release UAT sign-off checklist (`v0.2` -> `v1.0`). | QA Lead / Tech Crew | `2026-12-18` | **Scheduled** | `tests/unit/ticket-status-route.test.ts` + UAT Sign-off Sheet in Google Drive. |
| **CAPA-08** | `INC-004` | **Corrective & Preventive** | Lift toast stack to `bottom-20 md:bottom-5` (`components/ui/toast.tsx`) and require `1440×900` + `390×844` visual overflow/overlay inspection for UI releases. | Bagas Pratama Junianika | `2026-12-15` | **Done** | `components/ui/toast.tsx` updated; Playwright `overflowChecks` (`1440===1440`, `390===390`) verified `0` overflow across viewports. |

---

## Continuous Verification Schedule

- **Next Production Gate Check:** Re-run `BASE_URL=https://haris-isapm.vercel.app npm run smoke-test` + test 1 live Reporter upload + 1 Technician Hold/Resolve cycle on `https://haris-isapm.vercel.app` immediately after merging this release branch (`bagas` -> `main`). Target verification completion: **`2026-12-16`**.
- **30-Day Post-Handover Review:** Review `KPI_SQL_QUERY.sql` results (`Traceability`, `Intake completeness`, `Triage time`, `SLA compliance`) with Unit Head on **`2026-12-22`** to confirm sustained `>= 85%` SLA compliance on live tickets.
