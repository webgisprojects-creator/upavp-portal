# Runbook

Day-to-day operations and what to do when something is wrong. Commands assume the SSH alias `pre-prod` (27.100.38.131).

## Quick checks

```bash
curl -s https://27.100.38.133/AwasVikas/revision.json                 # which commit is live, who built it
bash infra/deploy/smoke-test.sh https://27.100.38.133       # full health check
bash infra/deploy/rollback.sh --list                            # releases on the server
ssh pre-prod 'df -h / | tail -1; du -sh /var/cache/nginx/upavp_tiles; systemctl is-active nginx'
```

## Routine tasks

| Task | How |
|---|---|
| Deploy | Merge to `main` (automatic) or Actions -> CD -> Run workflow -> `deploy` |
| Roll back | Actions -> CD -> Run workflow -> `rollback`, or `bash infra/deploy/rollback.sh [release]` |
| Warm map tiles | `infra/deploy/warm_cache.py` only knows the retired `AwasVikas` layers; the new dashboard requests free-form images, which are not tile-cached |
| Clear the server tile cache | `ssh pre-prod 'rm -rf /var/cache/nginx/upavp_tiles/* && systemctl reload nginx'` (and truncate the layer in GeoServer's GWC; browsers keep tiles 1 day) |
| See nginx errors | `ssh pre-prod 'tail -50 /var/log/nginx/error.log'` |
| Disk space | `ssh pre-prod 'df -h /'`; releases are auto-pruned to 5; look at other large data on the server |

## Incident checklist: "the site is down / broken"

1. **Is it really down?** `curl -I https://27.100.38.133/AwasVikas/` from two places.
2. **Was there a deployment just now?** `curl .../revision.json`; check the CD run. If yes -> **roll back first, investigate after.**
3. **Server side:** `ssh pre-prod 'systemctl status nginx --no-pager | head; nginx -t'`. If `nginx -t` fails, restore the last good config with `sudo /opt/upavp/bin/install-nginx-conf restore` (backups are in `/var/backups/upavp/`) and `sudo systemctl reload nginx`.
4. **Only the map is broken?** Probably GeoServer, not the portal (see below). The login and the dashboard shell keep working.
5. **Write down** what happened, what fixed it, and what would have prevented it.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| CD fails at "Configure SSH" / "Deploy" | missing/expired secret, SSH not reachable from GitHub | check `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`; see github-setup.md section 5 |
| CD: `another deployment is running (lock held)` | a deploy/rollback is in progress (or died) | wait; if stuck: `ssh pre-prod 'fuser /var/www/upavp-portal/.deploy.lock'` and investigate before removing |
| CD: `nginx -t failed - live site NOT changed` | error in `infra/nginx/upavp-portal.conf` | read the nginx lines above it, fix in a PR (CI's nginx check should have caught it) |
| Smoke test fails -> auto-rollback happened | new release is broken | open the failed run; fix forward in a PR |
| Map layers blank / red banner "failed to load" | GeoServer slow or down | check with ONE small image, not capabilities: `curl -so /dev/null -w '%{http_code} %{content_type}
' "http://162.245.218.6:8080/geoserver/wms?service=WMS&version=1.1.1&request=GetMap&layers=Landuse_LULC:scheme_boundary_hardoi&styles=&bbox=80.13,27.38,80.15,27.40&width=64&height=64&srs=EPSG:4326&format=image/png"`; tell the GeoServer owner |
| One Vrindavan layer is blank but the others draw (GeoServer answers 200 with an XML error) | an SLD names a database column that no longer exists | request the layer with its style and read the message: `...&layers=Planning:vrindavan_layout&styles=vrindavan_PropertyType_label_plot_cat...` -> `The style specifies an attribute named 'x', not found`. Fix the column in the SLD and in `apps/dashboard/src/config/layoutFields.js` |
| GeoServer answers 503 to everything after a reload | **never send `GetCapabilities` to the global endpoint right after a reload or restart**: it reads the column list of all ~600 layers over the 244 ms link, one at a time, under one lock; every repeat adds another pass and blocks all other requests (incident 2026-10-29). Send nothing and let it finish; check progress in `/opt/geoserver/data_dir/logs/geoserver.log` ('running requests / blocked requests') |
| A layer is very slow the first time | GeoServer is 244 ms away | see architecture section 6 |
| Style/data changed but map shows old picture | cached tiles | clear nginx cache + truncate GeoServer GWC; hard-refresh |
| `X-Edge-Cache` is always `MISS` | response is not an image, or request is not `GetMap` | expected for errors/capabilities; otherwise check the cache directory exists |
| pgAdmin: "database postgres does not exist" | wrong maintenance DB | use `upavp_geo` as Maintenance database |
| A user cannot sign in | wrong password, locked (5 mistakes) or disabled | `node infra/server/portal-user.mjs events`, then `enable <id>` or `passwd <id>` |
| Dashboard or maps answer 500 for everyone | the API (which checks sign-in) is down | on the server: `systemctl status upavp-api`, `journalctl -u upavp-api -n 50` |

## Dedicated GeoServer (primary since the cut-over PR)

The portal's `/geoserver/` now goes to the DEDICATED GeoServer on db-primary (27.100.38.132:8081, next to the database, no other users).
The shared GeoServer (162.245.218.6:8080) stays configured as nginx's `backup` upstream and is used automatically only while the dedicated one fails.

Why: on 12 Nov 2026 the shared GeoServer was handling ~2,500-3,000 requests/min for another portal (via 27.100.38.133); our map got HTTP 504 and the
red "failed to load" banner. The same 1331x975 Vrindavan view takes 0.3-0.5 s on the dedicated server and 4.5 s on the shared one.

After the PR is merged and CD has deployed it:
1. Check one small image through the portal: `curl -s -o /dev/null -w '%{http_code} %{content_type}\n' 'https://27.100.38.133/AwasVikas/geoserver/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&FORMAT=image/png&LAYERS=Planning:vrindavan_layout&STYLES=&WIDTH=64&HEIGHT=64&SRS=EPSG:3857&BBOX=9012015,3093779,9013415,3095179'`
2. Mark the cut-over so the sync script can never overwrite layers published on the dedicated server: `ssh db-primary 'sudo touch /var/lib/geoserver-upavp/CUTOVER_DONE'`
3. From now on publish layers and edit styles on the DEDICATED GeoServer (it listens on 127.0.0.1 and the portal servers only; use an SSH tunnel: `ssh -L 8081:127.0.0.1:8081 db-primary`, then http://localhost:8081/geoserver/web/; admin password: `/root/upavp_geo_setup/geoserver_admin.txt` on db-primary, root only). Changes made on the shared GeoServer no longer reach the portal.
4. The Masterplan 2031 layer and its colours are published with `infra/geoserver-local/publish-masterplan.sh` (style in `geoserver/styles/planning/`; the usage is at the top of the script). Run it again after changing the style or rebuilding the GeoServer.
5. Vrindavan data tables (schema `lucknow`): `vrindavan_layout` (plots), `sector_boundary`, `vrindavan_roads`, `vrindavan_railway`. Replaced tables are kept in schema `lucknow_backup`. The plot colours by scheme are generated with `node geoserver/tools/make_scheme_style.mjs` from `apps/dashboard/src/config/schemeColors.js`; roads and railway styles are in `geoserver/styles/planning/`.
4. Roll back = revert the PR (nginx points at the shared GeoServer again).

Before the cut-over, `infra/geoserver-local/sync-config.sh` copies the UPAVP workspaces from the shared to the dedicated server (it refuses to run once the marker exists).

## Search / chart API (`apps/server`)

The dashboard's scheme/sector/plot search, cadastral search and layout chart call `/api/...`. nginx forwards `/api/` to a small Node
service on `127.0.0.1:3001` (systemd unit `upavp-api`). It reads the database with a **read-only** login (`upavp_geo_api`: SELECT on
`lucknow.vrindavan_layout` only) and GeoServer's WFS (the dedicated one).

| What | Where |
|---|---|
| Code | `apps/server` - shipped inside every release as `api/` (with production dependencies); the deploy restarts the service |
| Settings + DB password | `/etc/upavp/api.env` on pre-production (root-only, never in git) |
| Logs | `journalctl -u upavp-api -n 100` |
| Health | `curl http://127.0.0.1:8070/AwasVikas/api/health` -> `{"status":"ok","database":"connected"}` |
| Restart | `sudo systemctl restart upavp-api` |
| One-time setup | `infra/server/setup-api.sh install` (root) + `infra/server/db-api-role.sql` (postgres) |

If search or the chart shows an error: check health first. `database` errors -> password/role in `api.env`; 502 from nginx -> the service is
not running (`systemctl status upavp-api`). The chart answer is cached for 60 s, and every query is cancelled after 10 s.

## Contacts and access

Keep this table filled in (do **not** put passwords here):

| What | Where / who |
|---|---|
| Server SSH | `pre-prod`, `db-primary`, `geoserver` aliases (ask the project owner for access) |
| Database credentials | `/root/upavp_geo_setup/credentials.txt` on db-primary (root only) or the team password manager |
| GeoServer admin | GeoServer owner (shared with another portal) |
| GitHub admin | repository owner |

## Orthophoto (satellite view of Vrindavan)

Tiles live on pre-production in `/var/www/upavp-ortho` (not part of a release). To replace the imagery:
1. `python geoserver/tools/make_ortho_tiles.py <folder of .tif + .tfw> <empty folder>` (UTM 44N by default).
2. Upload the folder to `/var/www/upavp-ortho.new`, then swap it with `/var/www/upavp-ortho`.
3. Copy `extent3857`, `minZoom`, `maxZoom` from its `ortho.json` into `apps/dashboard/src/config/orthophoto.js` and release.
Browsers keep tiles for a month; use a new folder name and address if a replacement must show immediately.

## Village cadastral and dissolved Dhara 28 / 32

`geoserver/tools/prepare_villages.py` reads the five village shapefiles (Villages_01.12.26: Barauli Khalilabad, Birura, Haiwatmau Mawaiya, Kharika, Uthrethiya), unifies their columns, reprojects UTM 44N to 4326 and writes the cadastral plus the two Dhara boundaries. A parcel flagged `28` / `32` in the source is in that Dhara; the boundary is the OUTER limit of those parcels dissolved with a closing of 5 m (gaps up to 10 m), with every enclave filled (unnotified land such as railway land shows on the cadastral, where only notified parcels carry the tint), 40 cm of jitter removed and isolated notified blocks under 1 ha not drawn as a boundary (listed by the script; they still show tinted on the cadastral). The script prints a check by land type: every flagged parcel must lie inside the boundary, and what was filled or left out is listed. Kalli Paschim (not in the files) keeps its parcels from the previous table. Style: `geoserver/tools/make_cadastral_styles.mjs` (village colours in `apps/dashboard/src/config/villageColors.js`).
