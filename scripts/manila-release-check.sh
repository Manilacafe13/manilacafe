#!/usr/bin/env bash
# Run from any directory; never deploy, publish or connect to a real database.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(node -p 'process.versions.node.split(".")[0]')" != 24 ]]; then
  echo 'Använd Node 24 (npm exec --yes --package=node@24 -- bash scripts/manila-release-check.sh).' >&2
  exit 1
fi
unset MANILA_REWARDS_TEST_MONGO_URI
for app in backend frontend admin mobile admin-mobile; do
  (cd "$app" && npm ci && npm audit --audit-level=moderate)
done
(cd frontend && npm run build)
(cd admin && npm run build)
shopt -s nullglob
node --experimental-test-module-mocks --test backend/tests/*.test.js backend/tests/*.test.mjs frontend/tests/*.test.js frontend/tests/*.test.mjs admin/tests/*.test.js admin/tests/*.test.mjs
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
for app in mobile admin-mobile; do
  (cd "$app" && npm test && npm run typecheck && npm run lint && npx expo export --platform ios --platform android --output-dir "$dir/$app")
done
echo 'Lokala kontroller klara. Mongo-integration, signerade appar och verklig push/betalning verifieras separat.'
