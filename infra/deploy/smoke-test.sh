#!/usr/bin/env bash
# Quick checks that a deployed site is really working.
#
#   infra/deploy/smoke-test.sh <base-url> [expected-short-commit]
#
# Hard checks (the script fails, and the pipeline rolls back):
#   login page loads, the JS/CSS bundles of both pages load, the revision matches the build, the API reaches its database,
#   the dashboard, data and maps are CLOSED to visitors who are not signed in, GeoServer web UI and REST stay blocked.
# The test holds no password: that signed-in users get data is covered by /api/health (same database, same permissions).
set -uo pipefail

BASE="${1:?usage: smoke-test.sh <base-url> [expected-short-commit]}"
EXPECT="${2:-}"
FAIL=0

pass() { echo "  ok    $*"; }
fail() { echo "  FAIL  $*"; FAIL=1; }
warn() { echo "  warn  $*"; }

echo "== smoke test: $BASE"

body="$(curl -fsS --max-time 15 "$BASE/AwasVikas/" 2>/dev/null)" && grep -q 'id="root"' <<<"$body" && pass "login page loads" || fail "login page (/AwasVikas/)"

rev="$(curl -fsS --max-time 10 "$BASE/AwasVikas/revision.json" 2>/dev/null)"
if [ -n "$rev" ]; then
  if [ -n "$EXPECT" ] && ! grep -q "\"shortCommit\":\"$EXPECT\"" <<<"$rev"; then fail "revision.json is not commit $EXPECT: $rev"; else pass "revision $rev"; fi
else
  fail "revision.json missing"
fi

# the bundles of both pages must exist (catches a half-uploaded release)
login_assets="$(grep -oE '(src|href)="[^"]+\.(js|css)"' <<<"$body" | sed -E 's/.*="([^"]+)"/\1/')"
dash_assets="$(grep -oE '/AwasVikas/dashboard/assets/[^"]+\.(js|css)' <<<"$rev")"
[ -n "$dash_assets" ] || fail "revision.json does not list the dashboard bundles"
for asset in $login_assets $dash_assets; do
  [[ "$asset" != /* ]] && asset="/$asset"
  curl -fsS --max-time 20 -o /dev/null "$BASE$asset" 2>/dev/null && pass "asset $asset" || fail "asset $asset"
done

# the proxy must not expose the GeoServer admin UI / REST API
for path in /AwasVikas/geoserver/web/ /AwasVikas/geoserver/rest/workspaces; do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$BASE$path")"
  [ "$code" = 404 ] && pass "$path blocked ($code)" || fail "$path returned $code (expected 404)"
done

# the API must be up and able to use its database (layout table, PostGIS and the sign-in tables)
health="$(curl -fsS --max-time 20 "$BASE/AwasVikas/api/health" 2>/dev/null)"
grep -q '"status":"ok"' <<<"$health" && pass "API health (database connected)" || fail "API /api/health"

# nothing but the login page may be reachable without signing in
expect_code() {   # $1 = expected status, $2 = path
  local code; code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$BASE$2")"
  [ "$code" = "$1" ] && pass "closed without sign-in: ${2%%\?*} ($code)" || fail "$2 returned $code (expected $1)"
}
expect_code 302 /AwasVikas/dashboard/
expect_code 401 /AwasVikas/api/auth/me
expect_code 401 /AwasVikas/api/layout/schemes
expect_code 401 "/AwasVikas/geoserver/wms?SERVICE=WMS&REQUEST=GetCapabilities&x=smoke"
expect_code 401 "/AwasVikas/geoserver/Planning/wfs?service=WFS&request=GetFeature&x=smoke"

code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'Content-Type: application/json' -d '{}' "$BASE/AwasVikas/api/dss/query")"
[ "$code" = 401 ] && pass "closed without sign-in: /AwasVikas/api/dss/query ($code)" || fail "/AwasVikas/api/dss/query returned $code (expected 401)"

expect_code 401 /AwasVikas/ortho/ortho.json

# a wrong password is refused (a user that does not exist, so no real account is ever locked by this test)
code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H 'Content-Type: application/json' \
  -d '{"username":"smoke-test","password":"not-a-real-password"}' "$BASE/AwasVikas/api/auth/login")"
[ "$code" = 401 ] && pass "wrong password refused (401)" || fail "sign-in with a wrong password returned $code (expected 401)"

if [ "$FAIL" = 0 ]; then echo "== smoke test PASSED"; else echo "== smoke test FAILED"; fi
exit "$FAIL"
