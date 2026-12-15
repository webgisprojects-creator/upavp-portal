// The amenities of the Yojana (db/amenities.sql, served by /api/layout/amenities): schools, banks, hospitals, post offices, petrol pumps...
// Small round markers that appear when zoomed in (so they never crowd the map), under the plot numbers and the place names.
// Colours follow the AMRUT standard where it has a class (Educational, Health, Public & Semi-public, Religious, Commercial, Transportation, Utilities); never green (green is for parks).
export const AMENITY_MIN_ZOOM = 16        // markers appear from here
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
