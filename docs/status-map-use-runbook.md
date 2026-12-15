# Status map: fill = use, outline = status — apply, check, undo

What changes: when "Colour by allotment status" is ticked, a plot's **fill** shows what it is used for and its **outline** shows its status.
Nothing existing is changed or overwritten: two new columns, one new table, one new function, and two **new** styles
(`vrindavan_layout_status_use`, `vrindavan_layout_status_use_geom`). The live style `vrindavan_layout_status` stays as it is.

Files (all prepared, none applied):
| File | What |
|---|---|
| `db/plot-use.sql` | 2 columns (`use_group`, `sub_use`), the mapping table, `lucknow.refresh_plot_use()` |
| `db/tools/make_plot_use_map.mjs` → `db/plot-use-map.sql` | the mapping, made from the same rules the chart uses (`apps/server/src/utils/plotUse.js`) |
| `db/plot-use-undo.sql` | removes all of the above |
| `geoserver/styles/planning/vrindavan_layout_status_use*.sld` | the new styles (made by `geoserver/tools/make_plot_styles.mjs`) |
| `infra/geoserver-local/publish-status-use-style.py` | uploads only the 2 new styles; stops if GeoServer cannot see the columns |
| `apps/dashboard/src/config/statusMapStyle.js` | ONE value: `'status'` (live now) or `'use'` (new). Map style name and legend follow it. |

## Apply (in this order; each step is checked before the next)
1. **Save the current state**: note the dashboard release that is live, and take a screenshot of the status map at two zooms.
2. **Database** (run by someone with write rights):
   - `SELECT * FROM lucknow.refresh_derived();`
   - `node --env-file=apps/server/.env db/tools/make_plot_use_map.mjs` (reads only)
   - `psql -f db/plot-use.sql`
   - `psql --single-transaction -f db/plot-use-map.sql`  → one transaction; if any property plot has no mapping row it stops and changes nothing.
   - Check: `SELECT use_group, sub_use, count(*) FROM lucknow.vrindavan_layout GROUP BY 1,2;` must match the chart (22 groups, 18,259 property plots; public land has none).
3. **GeoServer**: admin page → Layers → `Planning:vrindavan_layout` → Data → **Reload feature type** (do it on every GeoServer the portal can reach). Then run `publish-status-use-style.py`.
4. **Look at the picture** with the new style name, caches bypassed: a known Allotted plot, a known Vacant plot, a park, a road. Test two touching plots with different status (see "Known limits").
5. **Switch the dashboard**: set `STATUS_MAP_STYLE = 'use'` in `statusMapStyle.js`, build and release. A new style name means new request URLs, so no old cached picture (nginx, GeoWebCache, browser) can show the old colours.
6. Check the live page at automatic opacity and two slider values; compare the map, the legend and the chart.

## Undo (fast first)
1. Set `STATUS_MAP_STYLE = 'status'`, release again (or re-deploy the previous release). The old style was never touched.
2. Only after nothing asks for the new style any more: `psql -f db/plot-use-undo.sql`.

## After any data load or change to `plotUse.js`
Run step 2 again (the same order). The mapping is made from the data of that day; a new spelling needs a new mapping row, and the step stops with a clear error if one is missing.

## Known limits (not yet seen on a real map)
- **Shared edges.** An outline is centred on the plot's edge, so two touching plots with different status share the same line; the one drawn later covers half. A thin dark edge pass is drawn on top so plots keep their shape. Not rendered or measured: check step 4.
- **Wide outlines** (up to 2.8 px close up) eat into small plots. If planners cannot spot the 20 Vacant plots in dense blocks, reduce the widths in `statusWidth` (`geoserver/tools/make_plot_styles.mjs`) and generate again.
- Far away the outline is a hairline: the status is read from the legend colours only when zoomed in.
- Not verified: the SQL function body (only its join was tested, read-only, against live data: 0 missing, same 22 groups and 18,259 plots as the chart); the GeoServer column reload; render time.
