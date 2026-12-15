// Names on the map are drawn ONCE, together, on top of every layer. If each layer drew its own names, a name would be covered by
// any boundary, road or fill drawn above its layer (the labels "going behind"), and two layers' names could land on each other.
// So every labelled layer has two styles on the map server (geoserver/tools/split_label_styles.py):
//   <style>_geom    its shapes only: drawn in the layer order, as before
//   <style>_labels  its names only: all layers' names are asked for in ONE request that is drawn above all shapes; the map server
//                   places them together and a higher label priority (set in those styles) wins when two names want the same spot.
// layer id -> the layer's usual style (when the viewer asks for none) and its names-only style
import { amrutStyle } from './amrutStyles.js'
export const LABELLED = {
  'vrindavan-layout': { base: 'Planning:vrindavan_layout_default', labels: 'Planning:vrindavan_layout_labels' },
  'vrindavan-roads': { base: 'Planning:vr_roads', labels: 'Planning:vr_roads_labels' },
  'vrindavan-sector-boundary': { base: 'Planning:vr_sector_boundary', labels: 'Planning:vr_sector_boundary_labels' },
  'vrindavan-village-boundary': { base: 'Planning:vr_village_boundary', labels: 'Planning:vr_village_boundary_labels2' }, // v2: names stay on screen while panning and zooming
  'vrindavan-scheme-boundary': { base: 'Planning:vr_scheme_boundary', labels: 'Planning:vr_scheme_boundary_labels' },
  'vrindavan-village-cadastral': { base: 'Planning:vr_cadastral_village', labels: 'Planning:vr_cadastral_village_labels' },
  'vrindavan-landuse': { base: amrutStyle('Planning:vr_landuse'), labels: 'Planning:vr_landuse_labels' },
  'vrindavan-amenities': { base: 'Planning:vr_amenities', labels: 'Planning:vr_amenities_labels' },
  'vrindavan-masterplan-2031': { base: amrutStyle('Planning:masterplan2031_lucknow_v2'), labels: 'Planning:masterplan2031_lucknow_v2_labels' }, // the names style is the same for both
}

// the style to ask for when drawing a layer's shapes (layers without names keep the style they had)
export function geometryStyle(layerId, style) {
  const labelled = LABELLED[layerId]
  if (!labelled) return style ?? ''
  return `${style || labelled.base}_geom`
}

// the request that draws the names of the visible layers together: { LAYERS, STYLES, CQL_FILTER? } or null when nothing is labelled
// `quiet`: layers whose names are left out in this view (the Masterplan view reads the Masterplan's names, not every plot's)
export function labelRequest(layers, visibleLayers, layerFilters = {}, quiet = []) {
  const shown = layers.filter(({ id }) => LABELLED[id] && visibleLayers[id] && !quiet.includes(id))
  if (!shown.length) return null
  const filters = shown.map(({ id }) => layerFilters[id] || 'INCLUDE')
  return {
    LAYERS: shown.map(({ layer }) => layer).join(','),
    STYLES: shown.map(({ id }) => LABELLED[id].labels).join(','),
    ...(filters.some((filter) => filter !== 'INCLUDE') ? { CQL_FILTER: filters.join(';') } : {}),
  }
}
