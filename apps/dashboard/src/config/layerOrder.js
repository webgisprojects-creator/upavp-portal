// Drawing order of the map layers, bottom to top. One rule for the whole dashboard, whatever order the layers were
// switched on or first created in (OpenLayers otherwise stacks by creation order).
//
// Reasoning (what each SLD actually draws):
//   masterplan      planning background               -> below every thematic layer
//   villagearea     Vrindavan village polygons, FILLED dark blue -> the very bottom: the plots are drawn over them
//   lulc / layout   opaque FILLED polygons          -> the thematic base, everything else must sit above them
//   landuse         filled plot land use (Vrindavan sector 6) -> just above the layout it refines
//   railway         a line                           -> infrastructure over the areas
//   cadastral       1 px parcel lines + gata numbers -> fine detail over the areas
//   sector          green sector outlines + names    -> planning division, under the village line
//   village         3 px black line + village names  -> administrative boundary
//   scheme          3 px purple line                 -> the project outline, under the two Dhara lines
//   dhara           Dhara 28 (yellow) / Dhara 32 (red) outlines -> statutory boundaries: the top of all lines, even when the scheme boundary is the focus
// Basemap imagery is drawn first; the Esri place-name labels of the "Hybrid" basemap are drawn above the data
// (they are transparent), because under the opaque LULC they were never visible.
// The place names stay on top of everything, including highlights and selected plots (z-indexes 850-1000).

export const BASEMAP_Z_INDEX = { imagery: 0, orthophoto: 0.5, labels: 2000 }
// our own names (sectors, schemes, roads, plots): above the highlights (850-1000) and the basemap's place names
export const NAMES_Z_INDEX = 2100

// Stacking rules (cartographic hierarchy, the same on every map):
//   1. Areas below, lines above: every filled layer (zone 1-29) lies under every line layer (zone 30-59), so a boundary is never
//      hidden by a fill, whatever the viewer switched on.
//   2. Inside a class the fixed order below applies (Masterplan, plots, land use, roads, cadastral; railway, sector, village, Dhara,
//      scheme).
//   3. FOCUS: the layer that matters at this moment is lifted to the top of its own class. A view names its focus layers; with no
//      view the layer the viewer switched on last is the focus. A filled focus layer comes to the front of the areas but stays under
//      the lines; a line focus layer comes in front of all lines.
const DATA_Z_INDEX = { masterplan: 1, lulc: 8, layout: 10, landuse: 15, roads: 18, cadastral: 32, railway: 30, sector: 35, villagearea: 38, village: 40, scheme: 45, dhara: 50, amenity: 55 }
const FILL_ROLES = new Set(['masterplan', 'lulc', 'layout', 'landuse', 'roads'])
// Vrindavan's village cadastral is the one cadastral with a tint (acquisition status), so it counts as an area; the other cities' cadastral
// layers are thin parcel lines and stay above their railway.
const isArea = (id) => FILL_ROLES.has(layerRole(id)) || id === 'vrindavan-village-cadastral'
const DEFAULT_Z_INDEX = 15
const DHARA_BASE = 50
const TOP_OF_AREAS = 28.5
const TOP_OF_LINES = 59
const LEGEND_ROLES = new Set(['villagearea', 'layout', 'landuse', 'cadastral', 'sector', 'village', 'dhara', 'masterplan', 'scheme'])

export function layerRole(id) {
  // Lucknow's "Village Boundary" is a FILLED layer (unlike the 3 px black village lines of the other cities), so it is a base layer
  if (id.includes('village-boundary')) return 'villagearea'
  if (id.includes('amenit')) return 'amenity' // small icons: above every line, under the names
  if (id.includes('lulc')) return 'lulc'
  if (id.includes('roads')) return 'roads'
  if (id.includes('layout')) return 'layout'
  if (id.includes('landuse')) return 'landuse'
  if (id.includes('railway')) return 'railway'
  if (id.includes('cadastral')) return 'cadastral'
  if (id.includes('sector')) return 'sector' // after 'landuse': the sector 6 land use layer is a filled layer, not an outline
  if (id.includes('dhara')) return 'dhara'
  if (id.includes('masterplan')) return 'masterplan'
  if (id.includes('village')) return 'village'
  if (id.includes('scheme')) return 'scheme'
  return 'other'
}

export function drawOrder(id, focus = []) {
  // Dhara 32 lies inside Dhara 28 and is drawn above it
  const base = id === 'vrindavan-village-cadastral' ? 22 : (DATA_Z_INDEX[layerRole(id)] ?? DEFAULT_Z_INDEX) + (id === 'dhara-32' ? 1 : 0)
  const rank = focus.indexOf(id)
  if (rank < 0) return base
  // the scheme boundary may come forward as a focus layer, but never over the two Dhara lines (the owner's rule)
  if (layerRole(id) === 'scheme') return Math.min(TOP_OF_LINES - rank * 0.1, DHARA_BASE - 0.5)
  // the first focus layer is the topmost of its class, the next one just below it
  return (isArea(id) ? TOP_OF_AREAS : TOP_OF_LINES) - rank * 0.1
}

// Filled and overlay layers that benefit from transparency control get a slider in the panel.
export function hasOpacitySlider(id) {
  // (Vrindavan's village boundary is a line now, so it has no slider)
  return ['lulc', 'layout', 'landuse', 'masterplan'].includes(layerRole(id))
}

// The starting transparency of every filled layer that is switched on, so layers lying on each other stay readable
// without the viewer touching anything: the topmost filled layer is solid, each one below it is 15 points more transparent
// (at most 45), because the layer underneath is what the layer above has to let through. A layer on its own is never
// made transparent. The viewer's own slider setting replaces this until reset. Works for any scheme added later: it only
// needs the layer ids, their draw order and which of them are filled.
export function autoTransparency(filledVisibleIds) {
  const ranked = [...filledVisibleIds].sort((a, b) => drawOrder(b) - drawOrder(a))
  return Object.fromEntries(ranked.map((id, rank) => [id, Math.min(rank * 15, 45)]))
}

export function hasMapLegend(id) {
  // the Vrindavan roads and railway line have their own legend entries (the other cities' railway layers do not)
  return id === 'vrindavan-railway' || id === 'vrindavan-roads' || LEGEND_ROLES.has(layerRole(id))
}

// Same order as the map, topmost first - used for the layer panel, the legend and the click-to-identify popup.
export function topFirst(items, focus = []) {
  return [...items].sort((a, b) => drawOrder(b.id, focus) - drawOrder(a.id, focus))
}
