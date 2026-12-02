import { LAYOUT_FIELDS } from '../config/layoutFields.js'
import { matchesRoadWidth } from './vrindavan.js'

// Scope uses exact raw values, matching the existing map's scheme/sector filters.
export function buildLayoutChartClasses(rows, categoryProperty, scope = null) {
  const totals = new Map()
  const names = new Map()
  const isPropertyType = categoryProperty === LAYOUT_FIELDS.propertyType
  for (const row of rows) {
    if (scope?.schemeValues != null) {
      const unspecified = row.scheme == null || row.scheme === ''
      if (!scope.schemeValues.includes(row.scheme) && !(scope.includeUnspecified && unspecified)) continue
    }
    if (scope?.sectorValues != null && !scope.sectorValues.includes(row.sector)) continue
    if (!matchesRoadWidth(row.main_road_width_m, scope?.roadWidth)) continue
    // public land (parks, green belt, schools, utilities, roads, railway land) is not a property: the type and status charts leave it
    // out, the scheme chart (the area of the scheme) keeps it
    if (row.counts_as_property === false && categoryProperty !== LAYOUT_FIELDS.scheme) continue
    let raw = String(row[categoryProperty] ?? '').trim()
    // no recorded type but a clear category: counted as that type, named so that it is not mistaken for a PEMS record
    const inferred = isPropertyType && (!raw || raw.toLowerCase() === 'null') ? row.property_type_inferred : null
    if (inferred) raw = inferred
    let name = raw || (isPropertyType ? 'Null' : categoryProperty === 'status' ? 'Other or unspecified' : 'Unspecified')
    if (isPropertyType) {
      const normalized = raw.toLowerCase()
      name = normalized === 'null'
        ? 'Null'
        : normalized === 'residential'
          ? 'Residential'
          : normalized === 'non residential'
            ? 'Non Residential'
            : normalized === 'vacant'
              ? 'Vacant'
              : name
    }
    if (categoryProperty === 'status') {
      name = raw.toLowerCase() === 'alloted' ? 'Alloted' : raw.toLowerCase() === 'vacant' ? 'Vacant' : 'Other or unspecified'
    }
    const area = Number(row.area_ha)
    if (!Number.isFinite(area) || area < 0) throw new Error('Backend returned an invalid chart area.')
    if (inferred) name = `${name} (inferred)`
    const key = isPropertyType ? name.toLowerCase() : name
    names.set(key, names.get(key) ?? name)
    totals.set(key, (totals.get(key) || 0) + area)
  }
  return [...totals].map(([key, area]) => ({ name: names.get(key), area, subclasses: [] }))
    // schemes are a numbered series: list them in order (not recorded last); other charts list the largest first
    .sort(categoryProperty === LAYOUT_FIELDS.scheme
      ? (a, b) => Number(a.name === 'Unspecified') - Number(b.name === 'Unspecified') || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      : (a, b) => b.area - a.area)
}

const NATURE_NAMES = { park: 'Parks', 'green-belt': 'Green belt', institutional: 'Schools, hospitals and community', utility: 'Utilities', road: 'Roads', 'railway-land': 'Railway land', water: 'Canal and water', village: 'Existing village and encroachment', reserved: 'Land not yet planned' }

// the public land the type and status charts leave out: [{ name, area }] largest first, same scope as the chart
export function buildPublicLand(rows, scope = null) {
  const totals = new Map()
  for (const row of rows) {
    if (row.counts_as_property !== false) continue
    if (scope?.schemeValues != null) {
      const unspecified = row.scheme == null || row.scheme === ''
      if (!scope.schemeValues.includes(row.scheme) && !(scope.includeUnspecified && unspecified)) continue
    }
    if (scope?.sectorValues != null && !scope.sectorValues.includes(row.sector)) continue
    if (!matchesRoadWidth(row.main_road_width_m, scope?.roadWidth)) continue
    const name = NATURE_NAMES[row.nature] ?? 'Other public land'
    totals.set(name, (totals.get(name) || 0) + Number(row.area_ha || 0))
  }
  return [...totals].map(([name, area]) => ({ name, area })).sort((a, b) => b.area - a.area)
}
