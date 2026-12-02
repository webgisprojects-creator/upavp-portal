# Vrindavan map: what appears at which zoom

The styling lives on the map server: every layer's DEFAULT style there is the portal's style (published with
`infra/geoserver-local/publish-styles.py`). The dashboard names a style only for two modes of the plot layer:
`vrindavan_layout_status` (Property Status switched on) and `vrindavan_layout_outline` (under the Masterplan or DSS).

One filled layer at a time (plots, Masterplan, or the DSS selection); everything else is lines. Hybrid place names stay on top.

| Zoom (about) | Scale | Colour fills | Lines | Names |
|---|---|---|---|---|
| 12 - 13 | 1:140,000 - 1:70,000 | plots by scheme | scheme, village, Dhara | scheme names |
| 14 | 1:34,000 | plots by scheme | + sector | village, sector, main roads (18 m and wider) |
| 15 | 1:17,000 | plots by scheme | | sector, main roads |
| 16 | 1:8,500 | plots by property type | | sector, roads 9 m and wider |
| 17 | 1:4,300 | plots by property type | + cadastral | roads, gata numbers, plot category |
| 18 and closer | 1:2,100 | plots by property type | | plot numbers, lane names |

"Not recorded" is always white with dark diagonal lines, and says what is missing (scheme, type, status, payment, land use).

| Line | Meaning |
|---|---|
| thick purple, solid | scheme boundary |
| black, solid | Dhara 32 (official Section 32 boundary) |
| dark red line, white edge | Dhara 28 (official Section 28 boundary) |
| teal dash-dot, dark edge | village boundary |
| black short dashes | sector boundary |
| thin slate | cadastral (gata) |

Styles are generated: `node geoserver/tools/make_overlay_styles.mjs`, `make_plot_styles.mjs`, `make_scheme_style.mjs`, `make_masterplan_style.mjs`, `make_landuse_style.mjs` (sector 6). `infra/geoserver-local/publish-styles.py` then makes them each layer's default on the map server.
Names of different layers are drawn separately by the map server, so two layers' names can still meet in places.

Roads: grey with edges; orange dash-dot centre line from zoom 16; red edge-to-edge width arrows with the width in metres from zoom 17 (lanes from 18); the name runs along the road. Drawing columns: `infra/geoserver-local/road-labels.sql`. A road's popup section shows the clicked latitude and longitude with a Street View button (roads only).

## How solid the fills are at each zoom

Filled layers become lighter as the map zooms in, so the satellite image (and the orthophoto) shows through while the outlines and labels, which stay solid, carry the information. This is done by the map server (`fill-opacity` driven by the request scale, so QGIS and other clients get it too); the list is `apps/dashboard/src/config/zoomOpacity.js` and the plots the DSS draws in the browser use the same list.

| Zoom (scale) | Plots | Sector 6 land use | Masterplan | Road surface |
|---|---|---|---|---|
| 14 and below (1:34,000+) | 92% | 85% | 65-78% | 90% |
| 15-16 (1:8,600-34,000) | 82% | 75% | 50-65% | 90% |
| 17 (1:4,300-8,600) | 68% | 60% | 50% | 75% |
| 18 (1:2,133-4,300) | 52% | 45% | 35% | 75% |
| 19 and closer | 40% | 35% | 35% | 55% |

A layer lying on another filled layer (sector 6 land use on the plots) is lighter than the one below, so the two do not blend into a third colour. The slider in the layer panel is an extra, per viewer, on top of this.
