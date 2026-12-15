#!/usr/bin/env node
/**
 * Guards against the production alias silently serving a stale deployment.
 *
 * The app went through a full theme change (legacy navy/blue -> Architectural
 * Editorial burgundy/ivory). Because Vercel keeps serving the last successful
 * deployment when a new one is skipped or fails, production can look "unchanged"
 * even though `main` contains the new UI.
 *
 * This script proves the live CSS actually contains the current theme tokens and
 * none of the legacy palette.
 *
 * Usage:
 *   BASE_URL=https://haris-isapm.vercel.app node scripts/verify-theme.mjs
 *   BASE_URL=http://localhost:3000 node scripts/verify-theme.mjs
 */

const baseUrl = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const attempts = Number.parseInt(process.env.THEME_CHECK_ATTEMPTS || "6", 10);
const delayMs = Number.parseInt(process.env.THEME_CHECK_DELAY_MS || "10000", 10);

// Current "Architectural Editorial" palette.
const CURRENT_THEME_MARKERS = [
  "#4a201d", // burgundy
  "#e9e5da", // ivory canvas
];

// Legacy palette from the original navy/blue design.
const LEGACY_THEME_MARKERS = [
  "#f5f8fb", // legacy canvas
  "#1b365d", // legacy navy
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchText(url) {
  const res = await fetch(url, {
    headers: {
      // Bypass edge/HTML caching so we inspect the currently aliased deployment.
      "Cache-Control": "no-cache, no-store",
      Pragma: "no-cache",
    },
  });
  assert(res.status === 200, `GET ${url} returned HTTP ${res.status} (expected 200)`);
  return res.text();
}

async function collectCss() {
  // Cache-busting query keeps Vercel's edge from replaying an old HTML shell.
  const html = await fetchText(`${baseUrl}/login?theme-check=${Date.now()}`);
  const hrefs = [
    ...html.matchAll(/\/_next\/static\/css\/[^"']+\.css/g),
  ].map((match) => match[0]);

  assert(hrefs.length > 0, "No CSS bundles referenced by /login (cannot verify theme)");

  let css = "";
  for (const href of [...new Set(hrefs)]) {
    css += await fetchText(`${baseUrl}${href}`);
  }
  return css.toLowerCase();
}

async function checkOnce() {
  const css = await collectCss();
  const legacyFound = LEGACY_THEME_MARKERS.filter((marker) => css.includes(marker));
  const currentFound = CURRENT_THEME_MARKERS.filter((marker) => css.includes(marker));

  if (legacyFound.length > 0) {
    throw new Error(
      `Legacy blue theme is still live (found ${legacyFound.join(", ")}). ` +
        "The production alias is pointing at an old deployment, or the new deployment was not promoted."
    );
  }

  assert(
    currentFound.length > 0,
    `Current theme tokens not found in CSS (expected one of: ${CURRENT_THEME_MARKERS.join(", ")}). ` +
      "The deployed build is not the expected revision."
  );

  return currentFound;
}

async function run() {
  console.log(`Verifying theme tokens served by: ${baseUrl}`);

  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const found = await checkOnce();
      console.log(`[PASS] Current theme detected (${found.join(", ")}); legacy palette absent.`);
      return;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        console.warn(`[WAIT] Attempt ${attempt}/${attempts}: ${error.message} Retrying in ${delayMs}ms...`);
        await sleep(delayMs);
      }
    }
  }

  throw lastError;
}

run().catch((error) => {
  console.error(`[FAIL] Theme verification failed: ${error.message}`);
  process.exit(1);
});
