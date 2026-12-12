# Sprint 3 Evidence Template (CampusFix)

> Fill in **PR URL**, **CI Run URL**, and **Screenshot** after pushing branches and opening Pull Requests on GitHub.  
> Commit hashes below are copied directly from local `git log` (never invent hashes or URLs).

| Ticket | Status | Branch | Commit Hash(es) | PR URL | CI Run URL | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CF-71 [US-11]** Confirm/Reopen & Cron Secret | GAP fixed | `test/CF-71-74-audit-fixes` | `d2f7fb5`, `d03fee5` | TODO | TODO | TODO |
| **CF-72 [US-20]** Rating & Single Feedback | GAP fixed | `test/CF-71-74-audit-fixes` | `825d97b`, `d03fee5` | TODO | TODO | TODO |
| **CF-73 [US-13]** Unit Head Dashboard & Export | GAP fixed | `test/CF-71-74-audit-fixes` | `8b425e2`, `d03fee5` | TODO | TODO | TODO |
| **CF-74 [US-17]** Needs Info & Reject Validation | GAP fixed | `test/CF-71-74-audit-fixes` | `4d812d5`, `d03fee5` | TODO | TODO | TODO |
| **CF-75 [US-18]** Technician Workload View | Built | `feature/CF-75-technician-workload` | `43dd2b2`, `5766a8b`, `53ad82c` | TODO | TODO | TODO |
| **CF-76 [US-24]** Email Notifications (SMTP) | Built | `feature/CF-76-email-notifications` | `fcd99b8`, `f37381a`, `72ba4f4` | TODO | TODO | TODO |
| **CF-87 [DEV-05]** Repo Cleanup & Evidence | Implemented | `chore/CF-87-repo-cleanup` | TODO *(see `git log -1 chore/CF-87-repo-cleanup`)* | TODO | TODO | TODO |
| **CF-88 [DEV-06]** Handover & Secret Inventory | Implemented | `docs/CF-88-handover-inventory` | TODO *(see `git log -1 docs/CF-88-handover-inventory`)* | TODO | TODO | TODO |
| **CF-105 / CF-110** README, Demo Script & Contribution Data | Implemented | `docs/CF-105-readme-demo` | TODO *(see `git log -1 docs/CF-105-readme-demo`)* | TODO | TODO | TODO |

---

## Security & Secret Scan Findings Summary
- Tracked files checked with `git ls-files`: no `.env` files, no private keys, no cloud API secrets committed.
- Hardcoded fallback `JWT_SECRET` string in `middleware.ts` removed in `chore/CF-87-repo-cleanup` (fails closed if `JWT_SECRET` is unset).
- `.gitignore` updated to ignore `.env*` (except `.env.example`), `.swc`, `node_modules`, `.next`, `coverage`, and `public/uploads/*` (except `.gitkeep`).
- Demo/CI placeholder strings only appear in `.env.example`, `docker-compose.yml`, `Dockerfile` (build-time dummy values), `.github/workflows/ci.yml` (CI-only ephemeral Postgres), `prisma/seed.ts`, tests, Postman collection, and documentation.
