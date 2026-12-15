// Writes the style the ROADS layer is drawn with while a road width is chosen: the live road style (vr_roads_geom.sld) with the road
// fill and edge in the highlight colours of apps/dashboard/src/config/highlightStyles.js. Nothing else changes (centre line, width marks),
// so it is the same layer, stronger, in the same place. The labels keep coming from vr_roads_labels.
//   node geoserver/tools/make_road_match_style.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { ROAD_MATCH_HEX } from '../../apps/dashboard/src/config/highlightStyles.js'

const source = new URL('../styles/planning/vr_roads_geom.sld', import.meta.url)
const live = readFileSync(source, 'utf8')
const FILL = '#f1f3f4' // the live road fill and edge
const EDGE = '#80868b'
if (live.split(FILL).length !== 2 || live.split(EDGE).length !== 2) throw new Error('vr_roads_geom.sld no longer has exactly one road fill and one road edge: check the Road rule first')
const match = live.replace(FILL, ROAD_MATCH_HEX.fill).replace(EDGE, ROAD_MATCH_HEX.stroke).replaceAll('vr_roads_geom', 'vr_roads_match_geom')
writeFileSync(new URL('../styles/planning/vr_roads_match_geom.sld', import.meta.url), match)
console.log('written vr_roads_match_geom')
