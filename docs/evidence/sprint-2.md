# Sprint 2 Evidence Template (CampusFix)

> Fill in **PR URL**, **CI Run URL**, and **Screenshot** after pushing branches and opening Pull Requests on GitHub.  
> Commit hashes below are copied directly from local `git log` (do not invent or alter).

| Ticket | Audit Result | Branch | Commit Hash(es) | PR URL | CI Run URL | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CF-47 [US-08]** Admin assigns technician + target date | GAP fixed | `feature/CF-47-assign-technician` | `0465189`, `317c447` | TODO | TODO | TODO |
| **CF-46 [US-07]** Admin sets or confirms priority | PASS (no code gap) | *(none created — no gap)* | `4132820` *(already in main)* | TODO | TODO | TODO |
| **CF-52 [US-16]** Staff enters ticket for a verbal reporter | GAP fixed | `feature/CF-52-staff-create-ticket` | `4e13637` | TODO | TODO | TODO |
| **CF-49 [US-09]** Technician sees assigned jobs | PASS (no code gap) | *(none created — no gap)* | `4132820` *(already in main)* | TODO | TODO | TODO |
| **CF-45 [US-05]** Ticket detail + status timeline | PASS (no code gap) | *(none created — no gap)* | `4132820` *(already in main)* | TODO | TODO | TODO |
| **CF-51 [US-12]** In-app notification on status change | GAP fixed | `feature/CF-51-notifications` | `441003a` | TODO | TODO | TODO |
| **CF-48 [T-03]** Supertest, coverage, Postman, CI | Implemented | `test/CF-48-supertest-newman-ci` | `fa28b31`, `3a8d0d3`, `720452a`, `f58a137` | TODO | TODO | TODO |
| **CF-63** API Contract fix & Sprint 2 evidence docs | Implemented | `docs/CF-63-evidence` | TODO *(see `git log -1 docs/CF-63-evidence`)* | TODO | TODO | TODO |

---

## Local Verification Commands (for Evidence Capture)

```bash
# 1. Static checks & unit coverage
npx tsc --noEmit
npm run lint
npm run test:coverage

# 2. Live integration & Postman Newman checks (with PostgreSQL running)
npx prisma db push --skip-generate
npm run prisma:seed
npm run build
PORT=3001 npm run start &
API_BASE_URL=http://localhost:3001 npm run test:integration
npx --yes newman run postman/CampusFix.postman_collection.json --env-var baseUrl=http://localhost:3001
```
