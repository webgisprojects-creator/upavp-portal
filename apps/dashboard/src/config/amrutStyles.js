import { AMRUT_MASTERPLAN, AMRUT_LANDUSE } from './amrutColors.js'
// The Masterplan and the layout land use drawn in the colours of the AMRUT "Design & Standards" (geoserver/amrut/amrut-symbols.json).
// The four AMRUT styles are published on GeoServer (infra/geoserver-local/publish-amrut-styles.py, 2026-12-15) and checked.
// Undo: set this to false. It switches the map styles AND the legend colours together, so they cannot disagree.
export const AMRUT_STYLES = true

const TABLES = { masterplan: AMRUT_MASTERPLAN, landuse: AMRUT_LANDUSE }
// the colour a legend shows for a value: the AMRUT colour when the AMRUT styles are on and the standard has one, else the usual colour
export function amrutColor(kind, value, usual, enabled = AMRUT_STYLES) {
  return (enabled && TABLES[kind]?.[value]) || usual
}
// the usual style name, or its AMRUT version
export function amrutStyle(name, enabled = AMRUT_STYLES) {
  return enabled ? name.replace('masterplan2031_lucknow_v2', 'masterplan2031_lucknow_amrut').replace(/vr_landuse$/, 'vr_landuse_amrut') : name
}
