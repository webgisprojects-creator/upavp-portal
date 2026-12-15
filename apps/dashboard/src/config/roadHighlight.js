// How the Roads layer is asked for while a road width is chosen. The layer is the same one, drawn stronger in place (no second layer):
//  - only the roads of that width (CQL filter, made elsewhere)
//  - solid (ENV fo:1) instead of the see-through road fill, unless the viewer set the transparency himself
//  - the highlight style, once it is published on the map server (ROAD_MATCH_STYLE; null until then, the layer keeps its usual style)
export const ROADS_LAYER_ID = 'vrindavan-roads'
export const ROAD_MATCH_STYLE = null // 'Planning:vr_roads_match_geom' after geoserver/tools/make_road_match_style.mjs and publish-road-match-style.py

export function roadHighlightParams({ cqlFilter, setByViewer }) {
  if (!cqlFilter) return {}
  return { ...(setByViewer ? {} : { ENV: 'fo:1' }), ...(ROAD_MATCH_STYLE ? { STYLES: ROAD_MATCH_STYLE } : {}) }
}
