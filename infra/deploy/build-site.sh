#!/usr/bin/env bash
# Build both apps ONCE and package the result as one deployable artifact.
#
#   infra/deploy/build-site.sh            -> dist-site/portal-<commit>.tar.gz
#
# The artifact contains  site/AwasVikas/  (login; dashboard in dashboard/) and site/revision.json
# (which commit it was built from). The very same artifact is what CI uploads and what the deploy step ships,
# so what was tested is exactly what runs on the server ("build once, deploy many").
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
OUT="${OUT_DIR:-$ROOT/dist-site}"

# --- which commit is this? (works outside git too, e.g. when run from a zip)
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  COMMIT="$(git rev-parse HEAD 2>/dev/null || echo unknown)"
  BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
  git diff --quiet HEAD 2>/dev/null && DIRTY=false || DIRTY=true
else
  COMMIT=unknown BRANCH=unknown DIRTY=true
fi
SHORT="${COMMIT:0:12}"
BUILT_BY="${GITHUB_ACTOR:-${USER:-${USERNAME:-unknown}}}"

# --- build (CI always installs from the lockfile; locally node_modules is reused)
if [ -n "${CI:-}" ] && [ ! -d node_modules ]; then npm ci --no-audit --no-fund; fi
npm run build

# --- assemble
rm -rf "$OUT"
mkdir -p "$OUT/site/AwasVikas/dashboard"
cp -r apps/login/dist/. "$OUT/site/AwasVikas/"
cp -r apps/dashboard/dist/. "$OUT/site/AwasVikas/dashboard/"
test -f "$OUT/site/AwasVikas/index.html" && test -f "$OUT/site/AwasVikas/dashboard/index.html"

# --- the search/chart API (apps/server): code + production dependencies only, installed from its own lockfile
mkdir -p "$OUT/api"
cp -r apps/server/server.js apps/server/package.json apps/server/package-lock.json apps/server/src "$OUT/api/"
(cd "$OUT/api" && npm ci --omit=dev --no-audit --no-fund --silent)
test -f "$OUT/api/node_modules/express/package.json" && test -f "$OUT/api/server.js"

# the dashboard page needs a sign-in, so the smoke test reads the list of its bundles from here
ASSETS="$(grep -oE '/AwasVikas/dashboard/assets/[^"]+\.(js|css)' "$OUT/site/AwasVikas/dashboard/index.html" | sed 's/.*/"&"/' | paste -sd, -)"
printf '{"commit":"%s","shortCommit":"%s","branch":"%s","dirty":%s,"builtAt":"%s","builtBy":"%s","dashboardAssets":[%s]}\n' \
  "$COMMIT" "$SHORT" "$BRANCH" "$DIRTY" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$BUILT_BY" "$ASSETS" > "$OUT/site/revision.json"
cp "$OUT/site/revision.json" "$OUT/site/AwasVikas/revision.json"   # the public address; the root copy is for checks on the server

ARTIFACT="$OUT/portal-${SHORT}.tar.gz"
tar -C "$OUT" -czf "$ARTIFACT" site api
echo "artifact: $ARTIFACT ($(du -h "$ARTIFACT" | cut -f1))"
echo "$ARTIFACT" > "$OUT/ARTIFACT_PATH"
