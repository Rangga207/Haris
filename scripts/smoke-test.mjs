#!/usr/bin/env node
/**
 * Automated deployment smoke test for CampusFix (PRD Sections 19.3 & 19.5, TC-020).
 *
 * Usage:
 *   BASE_URL=http://localhost:3000 node scripts/smoke-test.mjs
 *   BASE_URL=https://your-app.vercel.app node scripts/smoke-test.mjs --health-only
 */

const baseUrl = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const healthOnly = process.argv.includes("--health-only");
const email = process.env.SMOKE_EMAIL || "admin@campusfix.edu";
const password = process.env.SMOKE_PASSWORD || "Password123!";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function checkHealthEndpoint(path) {
  const start = Date.now();
  const res = await fetch(`${baseUrl}${path}`, { headers: { Accept: "application/json" } });
  const elapsedMs = Date.now() - start;
  const body = await res.json().catch(() => ({}));

  assert(res.status === 200, `${path} returned HTTP ${res.status} (expected 200)`);
  assert(body.status === "ok", `${path} status is '${body.status}' (expected 'ok')`);
  assert(
    body.database === "connected",
    `${path} database is '${body.database}' (expected 'connected')`
  );
  assert(Boolean(body.version), `${path} missing version`);

  console.log(
    `[PASS] GET ${path} -> 200 OK (${elapsedMs}ms) | version=${body.version} | database=${body.database}`
  );
  return body;
}

async function run() {
  console.log(`Running CampusFix smoke tests against: ${baseUrl}`);

  // 1. Health endpoints (both /api/health and PRD /health alias)
  await checkHealthEndpoint("/api/health");
  await checkHealthEndpoint("/health");

  // 2. Login page reachable
  const loginPageRes = await fetch(`${baseUrl}/login`);
  assert(
    loginPageRes.status === 200,
    `GET /login returned HTTP ${loginPageRes.status} (expected 200)`
  );
  console.log(`[PASS] GET /login -> 200 OK`);

  if (healthOnly) {
    console.log("Smoke test completed (--health-only mode).");
    return;
  }

  // 3. Authentication smoke test
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const loginData = await loginRes.json().catch(() => ({}));
  assert(
    loginRes.status === 200,
    `POST /api/auth/login failed with HTTP ${loginRes.status}: ${loginData.message || ""}`
  );

  const setCookie = loginRes.headers.get("set-cookie") || "";
  const cookieMatch = setCookie.match(/campusfix_session=[^;]+/);
  assert(Boolean(cookieMatch), "POST /api/auth/login did not set campusfix_session cookie");
  const cookieHeader = cookieMatch[0];
  console.log(`[PASS] POST /api/auth/login -> 200 OK (role=${loginData.user?.role})`);

  // 4. Authenticated core read endpoints
  const ticketsRes = await fetch(`${baseUrl}/api/tickets?limit=5`, {
    headers: { Cookie: cookieHeader },
  });
  const ticketsData = await ticketsRes.json().catch(() => ({}));
  assert(
    ticketsRes.status === 200 && Array.isArray(ticketsData.tickets),
    `GET /api/tickets failed with HTTP ${ticketsRes.status}`
  );
  console.log(
    `[PASS] GET /api/tickets -> 200 OK (returned ${ticketsData.tickets.length} tickets)`
  );

  const [bRes, cRes] = await Promise.all([
    fetch(`${baseUrl}/api/buildings`, { headers: { Cookie: cookieHeader } }),
    fetch(`${baseUrl}/api/categories`, { headers: { Cookie: cookieHeader } }),
  ]);
  assert(bRes.status === 200, `GET /api/buildings failed with HTTP ${bRes.status}`);
  assert(cRes.status === 200, `GET /api/categories failed with HTTP ${cRes.status}`);
  console.log(`[PASS] GET /api/buildings & GET /api/categories -> 200 OK`);

  console.log("ALL SMOKE TESTS PASSED.");
}

run().catch((err) => {
  console.error(`[FAIL] Smoke test failed: ${err.message}`);
  process.exit(1);
});
