#!/usr/bin/env bash
set -euo pipefail

# Vercel ignoreCommand convention:
#   exit 0 -> skip / ignore build
#   exit 1 -> proceed with build

BRANCH="${VERCEL_GIT_COMMIT_REF:-}"

if [[ "$BRANCH" == "main" ]]; then
  echo "VERCEL_GIT_COMMIT_REF is 'main'. Proceeding with Vercel production build."
  exit 1
fi

echo "Skipping Vercel deployment for branch '${BRANCH:-unknown}'. Only 'main' is allowed to deploy."
exit 0
