// What a plot is used for: ONE group (Residential, Commercial...) and, inside it, a sub-heading (Hotel and resort, EWS...).
//
// The layout's `category` column is free text typed over the years ("COMMERCIAL PLOT", "Commercial", "Commercial Plots", "COMMERCIAL"
// all mean the same), so the variants are clubbed here, in one place. The rules follow the ones the database already uses
// (db/refresh-derived.sql: property_type_inferred, housing_segment) and only add the finer headings.
//
// The first rule that matches wins, so the order matters: the specific uses (hotel, school...) come before the general words
// ("plot", "house") that would also match them.

export const USE_GROUPS = {
  residential: 'Residential',
  groupHousing: 'Group housing',
  commercial: 'Commercial',
  institutional: 'Institutional',
  mixed: 'Mixed use',
  notStated: 'Use not stated',
}

const text = (value) => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
const SEGMENTS = new Set(['EWS', 'LIG', 'MIG', 'HIG'])

// [pattern, group, sub-heading]
const CATEGORY_RULES = [
  [/group housing|\bgh\b/, USE_GROUPS.groupHousing, 'Group housing plots'],
  // things that are not a house or a shop even when their name contains "house" or "plot"
  [/garbage|water tank|over head tank|\boht\b|sub ?station|transformer|pump house|toilet|urinal|\btw\b|\buti?\b|\but\b|utilit|utikity|\bsdt\b|grave|samadhi|masjid|boundary|pipal|pond|rasta|paving|built ?up|structure|tin shade|store of|greenhut|parking|not feasible|khaasra|khasra/,
    USE_GROUPS.notStated, 'Utility, structure or other'],
  // commercial: specific headings first, then the general word
  [/hotel|resort|dormitory/, USE_GROUPS.commercial, 'Hotel and resort'],
  [/multiplex|mall|\bmtlx\b/, USE_GROUPS.commercial, 'Multiplex and mall'],
  [/\bit plots?\b/, USE_GROUPS.commercial, 'IT plots'],
  [/vegetable/, USE_GROUPS.commercial, 'Vegetable market plots'],
  [/petrol|fuel station/, USE_GROUPS.commercial, 'Petrol pump'],
  [/l\.? ?s\.? ?c\b|\blsc\b|local shopping|shopping|kiosk|\bshops?\b|conv\.? ?shops|\bcsc\b/, USE_GROUPS.commercial, 'Shops, local shopping centres (LSC / CSC)'],
  [/commercial/, USE_GROUPS.commercial, 'Commercial plots (general)'],
  // institutional
  [/school|college|nurs[ae]ry|educational/, USE_GROUPS.institutional, 'School and education'],
  [/nursing|health|hospital|dispensary/, USE_GROUPS.institutional, 'Nursing home and health'],
  [/institution|\bins\b|public and semi|community/, USE_GROUPS.institutional, 'Other institutional'],
  [/mixed/, USE_GROUPS.mixed, 'Mixed land use'],
]

const LANDUSE_RULES = [
  [/commercial/, USE_GROUPS.commercial, 'Commercial plots (general)'],
  [/group housing/, USE_GROUPS.groupHousing, 'Group housing plots'],
  [/school|college|health|community|public facility/, USE_GROUPS.institutional, 'Other institutional'],
]

const RESIDENTIAL_WORDS = /plot|house|\bews\b|e\.w\.s|\blig\b|l\.i\.g|\bmig\b|m\.i\.g|\bhig\b|h\.i\.g|residential|\d+\/\d+|bhk|kastkar|sfs|s\.f\.s|premium|\bsq|vambay|duplex|\bhdc\b|h\.d\.c|\d+ ?m\b|rooms|type|block|sardar/

function residentialSub(c, segment) {
  if (SEGMENTS.has(segment)) return segment
  if (/sfs|s\.f\.s|premium|pre housing|diamond|pearl|platinum|semi fin/.test(c)) return 'Semi-finished and premium houses'
  if (/plot/.test(c)) return 'Residential plots'
  return 'Houses (group not stated)'
}

// category: free text; landuse: landusenam; propertyType: PEMS property_t; inferred: property_type_inferred (database); segment: housing_segment
export function classifyPlotUse({ category, landuse, propertyType, inferred, segment } = {}) {
  const c = text(category)
  const seg = String(segment ?? '').trim().toUpperCase()
  if (c) {
    for (const [pattern, group, sub] of CATEGORY_RULES) if (pattern.test(c)) return { group, sub }
    if (RESIDENTIAL_WORDS.test(c)) return { group: USE_GROUPS.residential, sub: residentialSub(c, seg) }
  }
  const u = text(landuse)
  if (u) {
    for (const [pattern, group, sub] of LANDUSE_RULES) if (pattern.test(u)) return { group, sub }
    if (/residential|house/.test(u)) return { group: USE_GROUPS.residential, sub: residentialSub(u, seg) }
  }
  // no readable category or land use: only the plain type is known
  const type = text(inferred) || text(propertyType)
  if (type === 'residential') return { group: USE_GROUPS.residential, sub: residentialSub('', seg) }
  if (type === 'non residential') return { group: USE_GROUPS.notStated, sub: 'Non-residential, use not stated' }
  return { group: USE_GROUPS.notStated, sub: 'Not recorded' }
}

// Rows of the layout summary come grouped by category text (many variants). This clubs them: each row gets use_group and sub_use,
// and rows that now share every value are added together, so the summary stays small. Public land (counts_as_property = false)
// has no use: it is not a property.
const KEY_FIELDS = ['scheme', 'sector', 'property_t', 'status', 'counts_as_property', 'nature', 'property_type_inferred', 'main_road_width_m']

export function aggregateByUse(rows) {
  const merged = new Map()
  for (const row of rows) {
    const { category, landuse, housing_segment: segment, plot_count: plots, area_ha: area, ...rest } = row
    const use = rest.counts_as_property === false
      ? { group: null, sub: null }
      : classifyPlotUse({ category, landuse, propertyType: rest.property_t, inferred: rest.property_type_inferred, segment })
    const key = JSON.stringify([...KEY_FIELDS.map((field) => rest[field] ?? null), use.group, use.sub])
    const total = merged.get(key) ?? { ...rest, use_group: use.group, sub_use: use.sub, plot_count: 0, area_ha: 0 }
    total.plot_count += Number(plots ?? 0)
    total.area_ha += Number(area ?? 0)
    merged.set(key, total)
  }
  return [...merged.values()]
}
