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
| red, solid | Dhara 32 |
| yellow long dashes, dark edge | Dhara 28 |
| teal dash-dot, dark edge | village boundary |
| black short dashes | sector boundary |
| thin slate | cadastral (gata) |

Styles are generated: `node geoserver/tools/make_overlay_styles.mjs`, `make_plot_styles.mjs`, `make_scheme_style.mjs`, `make_masterplan_style.mjs`.
Names of different layers are drawn separately by the map server, so two layers' names can still meet in places.

Roads: grey with edges; orange dash-dot centre line from zoom 16; red edge-to-edge width arrows with the width in metres from zoom 17 (lanes from 18); the name runs along the road. Drawing columns: `infra/geoserver-local/road-labels.sql`. A road's popup section shows the clicked latitude and longitude with a Street View button (roads only).
