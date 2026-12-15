// The amenities of the Yojana (db/amenities.sql, served by /api/layout/amenities): schools, banks, hospitals, post offices, petrol pumps...
// Small round markers that appear when zoomed in (so they never crowd the map), under the plot numbers and the place names.
// Colours follow the AMRUT standard where it has a class (Educational, Health, Public & Semi-public, Religious, Commercial, Transportation, Utilities); never green (green is for parks).
import { AMENITY_ICON_FILE, AMENITY_DEFAULT_ICON } from './amenityIcons.js'

// false: the markers come from our API (the first version); true: the map server draws them as the layer Planning:vrindavan_amenities with the icons and styles
// published by infra/geoserver-local/publish-amenities-layer.py. Switch it on only after that script has run.
export const AMENITIES_FROM_GEOSERVER = true
export const AMENITY_LAYER = { id: 'vrindavan-amenities', name: 'Amenities', layer: 'Planning:vrindavan_amenities' }
export const AMENITY_MIN_ZOOM = 12        // markers appear from here
export const AMENITY_LABEL_ZOOM = 18.5    // the name is written beside the marker from here
export const AMENITY_CATEGORIES = {
  'Education': '#312f7e',
  'Hospital / health': '#004d94',
  'ATM / Bank': '#0073b5',
  'Post office': '#0073b5',
  'Police / fire': '#0073b5',
  'Government office': '#0073b5',
  'Community centre': '#0073b5',
  'Religious place': '#e27492',
  'Hotel': '#ed765e',
  'Petrol pump': '#f09621',
  'Bus stop': '#927846',
  'Metro': '#927846',
  'Stadium': '#00ad9d',
  'Landmark': '#7e57c2',
  'Electric substation': '#da8e5e',
  'Communication tower': '#da8e5e',
  'Community toilet': '#7b858f',
  'Fire station': '#0073b5',
  'Graveyard': '#7b858f',
}
// icon size in pixels at a zoom: 12 px at zoom 16, 15 at 17, 19 at 18, 24 at 19, 30 from 20 (the SLD of geoserver/tools/make_amenity_assets.py uses the same steps)
export const amenityIconSize = (zoom) => (zoom >= 20 ? 30 : zoom >= 19 ? 24 : zoom >= 18 ? 19 : zoom >= 17 ? 15 : zoom >= 16 ? 12 : 10)
// the picture of a kind (the same SVG file the map server draws), for the checkboxes and the legend
const ICONS = import.meta.glob('../assets/amenities/*.svg', { eager: true, query: '?url', import: 'default' })
export const amenityIconUrl = (category) => ICONS[`../assets/amenities/${AMENITY_ICON_FILE[category] ?? AMENITY_DEFAULT_ICON}.svg`]
// the map server's filter for the kinds that are switched on ('' = all of them)
export function amenityCql(allCategories, offCategories) {
  const on = allCategories.filter((category) => !offCategories.has(category))
  if (on.length === allCategories.length) return ''
  return on.length ? `category IN (${on.map((category) => `'${category.replace(/'/g, "''")}'`).join(',')})` : 'INCLUDE AND 1=0'
}
export const amenityColor = (category) => AMENITY_CATEGORIES[category] ?? '#546e7a'
// the rows of the click popup: only what the amenity has
export function amenityRows(properties = {}) {
  const rows = [['Type', properties.category], ['Name', properties.name], ['Address', properties.address], ['Phone', properties.phone],
    ['Source', properties.source === 'OSM' ? 'OpenStreetMap (© OpenStreetMap contributors)' : 'UPAVP database']]
  return rows.filter(([, value]) => value != null && String(value).trim() !== '')
}
// [{ category, color, count }] largest first, for the legend and the panel
export function amenityCounts(collection) {
  const counts = new Map()
  for (const { properties } of collection?.features ?? []) counts.set(properties.category, (counts.get(properties.category) ?? 0) + 1)
  return [...counts].map(([category, count]) => ({ category, count, color: amenityColor(category) })).sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))
}
