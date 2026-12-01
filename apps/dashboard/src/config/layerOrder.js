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
//   dhara           Dhara 28 (yellow) / Dhara 32 (red) outlines -> statutory boundaries, kept visible over the village line
//   scheme          3 px red dashed line             -> the project outline: the most important line, never covered
// Basemap imagery is drawn first; the Esri place-name labels of the "Hybrid" basemap are drawn above the data
// (they are transparent), because under the opaque LULC they were never visible.
// The place names stay on top of everything, including highlights and selected plots (z-indexes 850-1000).

export const BASEMAP_Z_INDEX = { imagery: 0, orthophoto: 0.5, labels: 2000 }

const DATA_Z_INDEX = { masterplan: 1, villagearea: 38, lulc: 10, layout: 10, landuse: 15, railway: 20, cadastral: 30, sector: 35, village: 40, dhara: 45, scheme: 50 }
const DEFAULT_Z_INDEX = 15
const LEGEND_ROLES = new Set(['villagearea', 'layout', 'landuse', 'cadastral', 'sector', 'village', 'dhara', 'masterplan', 'scheme'])

export function layerRole(id) {
  // Lucknow's "Village Boundary" is a FILLED layer (unlike the 3 px black village lines of the other cities), so it is a base layer
  if (id.includes('village-boundary')) return 'villagearea'
  if (id.includes('lulc')) return 'lulc'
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

export function drawOrder(id) {
  // Dhara 32 lies inside Dhara 28 and is drawn above it
  return (DATA_Z_INDEX[layerRole(id)] ?? DEFAULT_Z_INDEX) + (id === 'dhara-32' ? 1 : 0)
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
export function topFirst(items) {
  return [...items].sort((a, b) => drawOrder(b.id) - drawOrder(a.id))
}
