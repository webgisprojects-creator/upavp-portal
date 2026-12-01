#!/usr/bin/env bash
# Publish the Lucknow Masterplan 2031 (table lucknow.masterplan_2031_lucknow) on the DEDICATED GeoServer as
# Planning:masterplan_2031_lucknow, with its colours. Safe to run again: existing pieces are updated, nothing is restarted.
#
#   scp geoserver/styles/planning/masterplan2031_lucknow.sld infra/geoserver-local/publish-masterplan.sh db-primary:/tmp/
#   ssh db-primary "sudo bash /tmp/publish-masterplan.sh /tmp/masterplan2031_lucknow.sld"
set -euo pipefail

SLD="${1:?usage: publish-masterplan.sh <style.sld>}"
GS=http://127.0.0.1:8081/geoserver
WS=Planning
STORE=Vrindavan_Scheme_layout
LAYER=masterplan_2031_lucknow
STYLE=masterplan2031_lucknow
PW="$(awk '/^password:/{print $2}' /root/upavp_geo_setup/geoserver_admin.txt)"
USER_NAME="$(awk '/^user:/{print $2}' /root/upavp_geo_setup/geoserver_admin.txt)"

# the password goes to curl on stdin, so it never shows in the process list or in any output
api() { printf 'user = "%s:%s"\n' "$USER_NAME" "$PW" | curl -sS -K - "$@"; }
status() { api -o /dev/null -w '%{http_code}' "$@"; }
need() { local want="$1" got="$2" what="$3"; [ "$got" = "$want" ] || { echo "FAILED: $what (HTTP $got, expected $want)"; exit 1; }; echo "ok: $what"; }

if [ "$(status "$GS/rest/workspaces/$WS/styles/$STYLE.json")" = 200 ]; then
  need 200 "$(status -X PUT -H 'Content-Type: application/vnd.ogc.sld+xml' --data-binary @"$SLD" "$GS/rest/workspaces/$WS/styles/$STYLE")" "style updated"
else
  need 201 "$(status -X POST -H 'Content-Type: application/vnd.ogc.sld+xml' --data-binary @"$SLD" "$GS/rest/workspaces/$WS/styles?name=$STYLE")" "style created"
fi

types="$GS/rest/workspaces/$WS/datastores/$STORE/featuretypes"
box='{"minx":80.65790,"maxx":81.12942,"miny":26.63250,"maxy":27.05985,"crs":"EPSG:4326"}'
if [ "$(status "$types/$LAYER.json")" = 200 ]; then
  echo "ok: layer already published"
else
  need 201 "$(status -X POST -H 'Content-Type: application/json' "$types" -d "{\"featureType\":{\"name\":\"$LAYER\",\"nativeName\":\"$LAYER\",\"title\":\"Lucknow Masterplan 2031\",\"srs\":\"EPSG:4326\",\"projectionPolicy\":\"FORCE_DECLARED\",\"enabled\":true,\"nativeBoundingBox\":$box,\"latLonBoundingBox\":$box}}")" "layer published"
fi

need 200 "$(status -X PUT -H 'Content-Type: application/json' "$GS/rest/layers/$WS:$LAYER" -d "{\"layer\":{\"defaultStyle\":{\"name\":\"$WS:$STYLE\"}}}")" "style set as default"

type="$(curl -s -o /dev/null -w '%{content_type}' --max-time 60 "$GS/$WS/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&FORMAT=image/png&TRANSPARENT=true&LAYERS=$WS:$LAYER&STYLES=&WIDTH=256&HEIGHT=256&SRS=EPSG:4326&BBOX=80.6579,26.6325,81.1294,27.0599")"
[[ "$type" == image/png* ]] && echo "ok: map image renders" || { echo "FAILED: no map image ($type)"; exit 1; }
