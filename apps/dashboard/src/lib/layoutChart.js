import { LAYOUT_FIELDS } from '../config/layoutFields.js'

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
    const raw = String(row[categoryProperty] ?? '').trim()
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
