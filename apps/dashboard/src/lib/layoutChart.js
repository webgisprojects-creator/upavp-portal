import { LAYOUT_FIELDS } from '../config/layoutFields.js'
import { matchesRoadWidth } from './vrindavan.js'
import { STATUS_ROW_ORDER, statusRowOf } from '../config/statusRows.js'

// Scope uses exact raw values, matching the existing map's scheme/sector filters.
// plot_count is the number of plots in that group (the server counts them next to the area); a missing one counts as 0 plots
function plotCount(row) {
  const count = Number(row.plot_count ?? 0)
  if (!Number.isFinite(count) || count < 0) throw new Error('Backend returned an invalid chart plot count.')
  return count
}

// the status chart splits each status by what the plots are used for: [{ name, area, count, subs: [{ name, area, count }] }].
// A property status has the fixed rows of config/statusRows.js (Residential, Non-residential, Type not recorded), read from the plot's
// property_t, in that order; public land lists its kinds, largest first. Each row has one sub-row, itself: the panel draws a single line.
function usesOf(groups) {
  const byArea = (a, b) => b.area - a.area
  const place = (name) => STATUS_ROW_ORDER.indexOf(name)
  return [...groups].map(([name, group]) => ({
    name,
    area: group.area,
    count: group.count,
    subs: [...group.subs].map(([subName, sub]) => ({ name: subName, ...sub })).sort(byArea),
  })).sort((a, b) => (place(a.name) >= 0 && place(b.name) >= 0 ? place(a.name) - place(b.name) : byArea(a, b)))
}

// a plot whose PEMS type is empty but whose category is clear is counted as that type and named so (it is not a PEMS record)
export const FROM_CATEGORY = ' (from category)'
// PEMS has typed something that is not a property type in the Property type column ("Vacant", "5425"): shown on its own, never guessed
export const WRONG_TYPE = 'Wrong type in PEMS'
// only what is certainly not a type: a number, or a status word. Any other text is kept as the type PEMS wrote.
const isNotAType = (value) => /^[0-9]+$/.test(value) || ['vacant', 'alloted', 'allotted'].includes(value)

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
    // public land (parks, green belt, schools, utilities, roads, railway land) is not a property: the type chart leaves it out, the
    // scheme chart (the area of the scheme) keeps it, the status chart shows it as its own "Public land" class
    const isPublic = row.counts_as_property === false
    if (isPublic && categoryProperty !== LAYOUT_FIELDS.scheme && categoryProperty !== 'status') continue
    let raw = String(row[categoryProperty] ?? '').trim()
    // no recorded type but a clear category: counted as that type, named so that it is not mistaken for a PEMS record
    const inferred = isPropertyType && (!raw || raw.toLowerCase() === 'null') ? row.property_type_inferred : null
    if (inferred) raw = inferred
    let name = raw || (isPropertyType ? 'Null' : categoryProperty === 'status' ? STATUS_NOT_RECORDED : 'Unspecified')
    if (isPropertyType) {
      const normalized = raw.toLowerCase()
      name = normalized === 'null'
        ? 'Null'
        : normalized === 'residential'
          ? 'Residential'
          : normalized === 'non residential'
            ? 'Non Residential'
            : raw && !inferred && isNotAType(normalized)
              ? WRONG_TYPE
              : name
    }
    if (categoryProperty === 'status') {
      const status = raw.toLowerCase()
      name = isPublic ? PUBLIC_LAND : status === 'alloted' ? 'Alloted' : status === 'vacant' ? 'Vacant' : !status || status === 'null' ? STATUS_NOT_RECORDED : STATUS_OTHER
    }
    const area = Number(row.area_ha)
    if (!Number.isFinite(area) || area < 0) throw new Error('Backend returned an invalid chart area.')
    if (inferred) name = `${name}${FROM_CATEGORY}`
    const key = isPropertyType ? name.toLowerCase() : name
    names.set(key, names.get(key) ?? name)
    const total = totals.get(key) ?? { area: 0, count: 0, uses: new Map() }
    const count = plotCount(row)
    total.area += area
    total.count += count
    // a property has a use group and a sub-heading; public land has a kind (parks, roads...) and nothing inside it
    const useGroup = isPublic ? (row.public_kind ?? NATURE_NAMES[row.nature] ?? 'Other public land') : statusRowOf(row.property_t)
    const subUse = useGroup
    if (categoryProperty === 'status' && useGroup) {
      const group = total.uses.get(useGroup) ?? { area: 0, count: 0, subs: new Map() }
      const sub = group.subs.get(subUse) ?? { area: 0, count: 0 }
      group.area += area
      group.count += count
      sub.area += area
      sub.count += count
      group.subs.set(subUse, sub)
      total.uses.set(useGroup, group)
    }
    totals.set(key, total)
  }
  return [...totals].map(([key, { area, count, uses }]) => ({
    name: names.get(key), area, count, subclasses: [],
    ...(categoryProperty === 'status' ? { uses: usesOf(uses) } : {}),
  }))
    // schemes are a numbered series: list them in order (not recorded last); other charts list the largest first
    .sort(categoryProperty === LAYOUT_FIELDS.scheme
      ? (a, b) => Number(a.name === 'Unspecified') - Number(b.name === 'Unspecified') || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      : categoryProperty === 'status'
        // the status chart keeps one fixed order, so the chart, the legend and the map style always read the same way
        ? (a, b) => statusPlace(a.name) - statusPlace(b.name)
        : (a, b) => Number(a.name === PUBLIC_LAND) - Number(b.name === PUBLIC_LAND) || b.area - a.area)
}

export const PUBLIC_LAND = 'Public land'
// the status chart tells apart what the map tells apart: a status that is not Alloted or Vacant ("Other status", purple) and a plot with
// no status at all ("Status not recorded", hatched). Two different things; the second is most of the old "Other".
export const STATUS_NOT_RECORDED = 'Status not recorded'
export const STATUS_OTHER = 'Other status'
// the order of the status chart and legend: Alloted, Vacant, Status not recorded, Other status, then Public land
const STATUS_ORDER = ['Alloted', 'Vacant', STATUS_NOT_RECORDED, STATUS_OTHER, PUBLIC_LAND]
const statusPlace = (name) => { const at = STATUS_ORDER.indexOf(name); return at < 0 ? STATUS_ORDER.length : at }
const NATURE_NAMES = { park: 'Parks', 'green-belt': 'Green belt', institutional: 'Institutional (kind not stated)', utility: 'Utilities', road: 'Roads', 'railway-land': 'Railway land', water: 'Canal and water', village: 'Existing village and encroachment', reserved: 'Land not yet planned' }

// the public land the type and status charts leave out: [{ name, area, count }] largest first, same scope as the chart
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
    const name = row.public_kind ?? NATURE_NAMES[row.nature] ?? 'Other public land'
    const total = totals.get(name) ?? { area: 0, count: 0 }
    total.area += Number(row.area_ha || 0)
    total.count += plotCount(row)
    totals.set(name, total)
  }
  return [...totals].map(([name, { area, count }]) => ({ name, area, count })).sort((a, b) => b.area - a.area)
}
