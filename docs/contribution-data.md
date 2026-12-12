# Individual Contribution Data Appendix (CF-110)

> **Scope**: Factual git commit and diff statistics extracted directly from the repository (`git log`) for author **`Rangga207`** (`git config user.name`). No narrative claims are included.

---

## 1. Summary Metrics (`git log --author="Rangga207"`, prior to `CF-105`/`CF-110` commit)

- **Git Author**: `Rangga207`
- **Date Range**: `2026-11-23` to `2026-12-12`
- **Total Commits on Current Branch**: `34` (`31` non-merge commits + `3` local integration merge commits)
- **Non-Merge File Touches**: `206` across `131` unique files
- **Non-Merge Line Delta**: `+27,005` insertions / `-416` deletions

*(Other authors in repository history: `bagaspra16` — `4` non-merge commits.)*

---

## 2. Commits Grouped by Ticket Key / Phase

### Sprint 1 / Phase 1–3 Foundation & Deployment
- `095676f` (`2026-11-23`): `feat: complete Phase 1 foundation, auth, master data, request submission, and admin inbox` (`69 files`, `+15723`)
- `a1da5b5` (`2026-11-23`): `feat: complete Phase 2 workflow, technician portal, notifications, and triage` (`28 files`, `+3653 / -1`)
- `87a7950` (`2026-11-24`): `first commit` (`1 file`, `+1`)
- `03f8ccd` (`2026-11-24`): `feat: complete Phase 3 closure, feedback, dashboard analytics, cron, and CSV export` (`21 files`, `+2478 / -34`)
- `cbaa135` (`2026-11-24`): `docs: add formal API contract and specification for QA` (`1 file`, `+674`)
- `570d876` (`2026-11-25`): `fix(docker): resolve docker-compose container build, prisma engine, and startup entrypoint` (`8 files`, `+56 / -10`)
- `3ffd844` (`2026-11-25`): `docs: comprehensive guide on all ways to run CampusFix in README` (`1 file`, `+218 / -43`)
- `4055f7a` (`2026-11-28`): `docs: translate entire README and all documentation to English` (`3 files`, `+112 / -94`)
- `a4860f9` (`2026-12-01`): `fix(ci): fix GitHub Actions build, lockfile platform compatibility, and test typecheck` (`5 files`, `+15 / -24`)

### CF-47 (Assign Technician + Target Date)
- `0465189` (`2026-12-11`): `fix(CF-47): reject past target dates and terminal tickets on assignment` (`3 files`, `+36 / -2`)
- `317c447` (`2026-12-11`): `test(CF-47): cover past date, terminal status, and reassignment closing` (`1 file`, `+45 / -4`)
- `c565c4f` (`2026-12-11`): `merge: integrate CF-47 assign technician fix`

### CF-52 (Staff Create on Behalf / Verbal Reporter)
- `4e13637` (`2026-12-11`): `fix(CF-52): validate channel/reporter and persist verbal reporter details` (`2 files`, `+74 / -10`)
- `dc3a46e` (`2026-12-11`): `merge: integrate CF-52 verbal reporter fix`

### CF-51 (In-App Notifications & Bell Badge)
- `441003a` (`2026-12-11`): `fix(CF-51): render live unread bell count and enforce 403 on foreign notifications` (`3 files`, `+29 / -7`)
- `ac904f6` (`2026-12-11`): `merge: integrate CF-51 notification bell and ownership fix`

### CF-48 (Supertest Integration, Coverage, Postman, CI)
- `fa28b31` (`2026-12-12`): `fix(CF-48): determine secure cookie flag from HTTPS headers instead of NODE_ENV` (`1 file`, `+22 / -4`)
- `3a8d0d3` (`2026-12-12`): `test(CF-48): expand unit tests to raise lib branch coverage above 87%` (`7 files`, `+789 / -18`)
- `720452a` (`2026-12-12`): `test(CF-48): add Supertest API integration suite and test:integration script` (`5 files`, `+689 / -5`)
- `f58a137` (`2026-12-12`): `ci(CF-48): update Postman collection and run integration + Newman in CI` (`2 files`, `+689 / -93`)

### CF-63 (API Contract & Sprint 2 Evidence)
- `0f228a8` (`2026-12-12`): `docs(CF-63): fix API contract merge GET path and add sprint 2 evidence template` (`2 files`, `+36 / -2`)

### CF-71 to CF-74 (Closure, Feedback, Dashboard KPI, Needs Info / Reject Fixes)
- `d2f7fb5` (`2026-12-12`): `fix(CF-71): enforce confirm/reopen role scoping and remove hardcoded cron secret` (`5 files`, `+28 / -5`)
- `825d97b` (`2026-12-12`): `fix(CF-72): enforce single feedback per ticket after RESOLVED/CLOSED for reporter only` (`4 files`, `+76 / -23`)
- `8b425e2` (`2026-12-12`): `fix(CF-73): return 401 before 403 on dashboard and export routes` (`3 files`, `+24 / -3`)
- `4d812d5` (`2026-12-12`): `fix(CF-74): validate status transitions with Zod and enforce reporter ownership` (`2 files`, `+41 / -21`)
- `d03fee5` (`2026-12-12`): `test(CF-71-74): add unit and integration tests for closure, feedback, KPI, and status checks` (`3 files`, `+373 / -4`)

### CF-75 (Technician Workload View)
- `43dd2b2` (`2026-12-12`): `feat(CF-75): add technician workload aggregation and API endpoint` (`3 files`, `+164`)
- `5766a8b` (`2026-12-12`): `feat(CF-75): add /admin/workload page and sidebar navigation` (`4 files`, `+259`)
- `53ad82c` (`2026-12-12`): `test(CF-75): add workload unit, Supertest, and Postman checks` (`5 files`, `+185 / -1`)

### CF-76 (Optional SMTP Email Notifications)
- `fcd99b8` (`2026-12-12`): `feat(CF-76): add optional nodemailer SMTP email sender and env schema` (`5 files`, `+134`)
- `f37381a` (`2026-12-12`): `feat(CF-76): hook reporter email alerts into ticket status transitions` (`2 files`, `+53 / -1`)
- `72ba4f4` (`2026-12-12`): `test(CF-76): add unit tests with mocked transport and document SMTP env` (`3 files`, `+189 / -1`)

### CF-87 (Repo Cleanup, Secret Scan, Sprint 3 Evidence)
- `d4b1cf4` (`2026-12-12`): `chore(CF-87): tighten gitignore, remove fallback middleware secret, add sprint 3 evidence` (`3 files`, `+30 / -6`)

### CF-88 (Handover & Environment/Secret Inventory)
- `948cf34` (`2026-12-12`): `docs(CF-88): add handover guide and environment/secret inventory` (`1 file`, `+110`)

### CF-105 & CF-110 (README Polish, Demo Script, Contribution Data Appendix)
- Committed on branch `docs/CF-105-readme-demo` (see `git log -n 2 docs/CF-105-readme-demo`).
