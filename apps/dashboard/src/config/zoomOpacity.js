// How solid each filled layer is drawn at each zoom. ONE list for the map server styles (generated from it by
// geoserver/tools/*.mjs) and for the plots the DSS draws in the browser, so both look the same.
//
// Cartographic reasoning: far away a fill must be strong, or thousands of small plots turn into a faint haze; close up the
// fill is a tint and the satellite imagery (the orthophoto) has to show through, with the outlines and the labels, which
// are never made transparent, carrying the information. A layer that lies ON another filled layer (sector 6 land use on
// the plots) is lighter than the one below it, so the two do not mix into a third, meaningless colour.
//
// Each ramp: [closest value, then pairs of (scale denominator, value from that scale outwards)].
//   scale 1:2,133 = web zoom 18, 1:4,300 = 17, 1:8,600 = 16, 1:17,000 = 15, 1:34,000 = 14, 1:68,000 = 13
export const ZOOM_OPACITY = {
  // plots: stronger than before (0.4 / 0.52 / 0.68 / 0.82 / 0.92): at 0.4 a yellow plot over green trees turned olive and the colours looked grey.
  // The browser sends this ramp to the map server as ENV=fo:<value> (components/MapContainer.jsx), so the published styles need no change.
  plots: [0.62, [2133, 0.7], [4300, 0.78], [8600, 0.86], [34000, 0.94]],
  landuse: [0.35, [2133, 0.45], [4300, 0.6], [8600, 0.75], [34000, 0.85]],
  masterplan: [0.35, [4300, 0.5], [17000, 0.65], [68000, 0.78]],
  roads: [0.55, [2133, 0.75], [8600, 0.9]],
}

const SCALE_AT_ZOOM_0 = 559082264.029 // map scale denominator of the web-map world tile pyramid at zoom 0

export const scaleAtZoom = (zoom) => SCALE_AT_ZOOM_0 / 2 ** zoom

// opacity of a ramp at a web-map zoom (used for the plots drawn in the browser)
export function opacityAtZoom(name, zoom) {
  const [closest, ...steps] = ZOOM_OPACITY[name]
  const scale = scaleAtZoom(zoom)
  let value = closest
  for (const [from, outward] of steps) if (scale >= from) value = outward
  return value
}

// the same ramp as a map server (SLD) fill-opacity parameter, driven by the scale of each request
export function sldFillOpacity(name) {
  const [closest, ...steps] = ZOOM_OPACITY[name]
  const args = [`<ogc:Function name="env"><ogc:Literal>wms_scale_denominator</ogc:Literal><ogc:Literal>8600</ogc:Literal></ogc:Function>`,
    `<ogc:Literal>${closest}</ogc:Literal>`, ...steps.flatMap(([from, value]) => [`<ogc:Literal>${from}</ogc:Literal>`, `<ogc:Literal>${value}</ogc:Literal>`])]
  // `fo` (ENV=fo:0.4 in the request) replaces the ramp: the viewer's own slider value, 1 = solid. Without it the ramp applies.
  return `<CssParameter name="fill-opacity"><ogc:Function name="env"><ogc:Literal>fo</ogc:Literal><ogc:Function name="Categorize">${args.join('')}</ogc:Function></ogc:Function></CssParameter>`
}
