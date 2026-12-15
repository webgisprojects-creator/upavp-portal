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

// lower case, one space between words, and spaced initials joined ("S. F. S.  80" -> "s.f.s. 80") so the rules below can see them
const text = (value) => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/\b([a-z])\. (?=[a-z]\.)/g, '$1.')
const SEGMENTS = new Set(['EWS', 'LIG', 'MIG', 'HIG'])

const UTILITY_SUB = 'Utility, structure or other'
const PARK_SUB = 'Park or green area'
// short codes (UT, UTI, TW) are only a weak sign of a utility: a real land use written next to them wins, so they are checked after the use rules
const WEAK_UTILITY = /\buti?\b|\but\b|\btw\b/

// [pattern, group, sub-heading]
const CATEGORY_RULES = [
  [/group housing|\bgh\b/, USE_GROUPS.groupHousing, 'Group housing plots'],
  // things that are not a house or a shop even when their name contains "house" or "plot"
  [/garbage|water tank|over head tank|\boht\b|sub ?station|transformer|transfarmer|pump house|toilet|urinal|utilit|utikity|\bsdt\b|grave|samadhi|masjid|boundary|pipal|pond|rasta|paving|built ?up|structure|tin shade|store of|greenhut|parking|not feasible|khaasra|khasra/,
    USE_GROUPS.notStated, UTILITY_SUB],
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
  // last, so a hotel or school next to the word park keeps its own use
  [/\bpark\b|\bparks\b|green belt|green area|\bgreen\b|garden|playground/, USE_GROUPS.notStated, PARK_SUB],
]

const LANDUSE_RULES = [
  [/commercial/, USE_GROUPS.commercial, 'Commercial plots (general)'],
  [/group housing/, USE_GROUPS.groupHousing, 'Group housing plots'],
  [/school|college|health|community|public facility/, USE_GROUPS.institutional, 'Other institutional'],
]

// "block" alone is not a house; "11/12/1" (three numbers) is a plot reference, only "31/63" (two numbers) is a house type
const RESIDENTIAL_WORDS = /plot|house|\bews\b|e\.w\.s|\blig\b|l\.i\.g|\bmig\b|m\.i\.g|\bhig\b|h\.i\.g|residential|(?<![\d/])\d+ ?\/ ?\d+(?![\d/])|bhk|kastkar|sfs|s\.f\.s|premium|\bsq|vambay|duplex|\bhdc\b|h\.d\.c|\d+ ?m\b|rooms|type|sardar/
const PLOTTED = /plotted|devlopment|development/
const SEGMENT_WORDS = [['EWS', /\bews\b|e\.w\.s/], ['LIG', /\blig\b|l\.i\.g/], ['MIG', /\bmig\b|m\.i\.g/], ['HIG', /\bhig\b|h\.i\.g/]]
const segmentIn = (t) => SEGMENT_WORDS.find(([, pattern]) => pattern.test(t))?.[0] ?? ''

function residentialSub(c, segment) {
  if (SEGMENTS.has(segment)) return segment
  if (PLOTTED.test(c)) return 'Residential plots' // plotted development: land is sold, no house is built
  if (/sfs|s\.f\.s|premium|pre housing|diamond|pearl|platinum|semi fin/.test(c)) return 'Semi-finished and premium houses'
  if (/plot/.test(c)) return 'Residential plots'
  return 'Houses (group not stated)'
}

// category: free text; landuse: landusenam; propertyType: PEMS property_t; inferred: property_type_inferred (database); segment: housing_segment
export function classifyPlotUse({ category, landuse, propertyType, inferred, segment } = {}) {
  const c = text(category)
  const u = text(landuse)
  // housing group: the category text first, then the recorded column, then the land use name ("MIG HOUSE")
  const seg = segmentIn(c) || String(segment ?? '').trim().toUpperCase() || segmentIn(u)
  const fromLanduse = () => {
    for (const [pattern, group, sub] of LANDUSE_RULES) if (pattern.test(u)) return { group, sub }
    if (/residential|house/.test(u)) return { group: USE_GROUPS.residential, sub: residentialSub(u, seg) }
    return null
  }
  if (c) {
    for (const [pattern, group, sub] of CATEGORY_RULES) if (pattern.test(c)) return { group, sub }
    if (WEAK_UTILITY.test(c)) {
      const byLanduse = u && fromLanduse()
      return byLanduse || { group: USE_GROUPS.notStated, sub: UTILITY_SUB }
    }
    if (RESIDENTIAL_WORDS.test(c)) return { group: USE_GROUPS.residential, sub: residentialSub(c, seg) }
  }
  if (u) {
    const byLanduse = fromLanduse()
    if (byLanduse) return byLanduse
  }
  // no readable category or land use: only the plain type is known
  const type = text(inferred) || text(propertyType)
  if (type === 'residential') return { group: USE_GROUPS.residential, sub: residentialSub('', seg) }
  if (type === 'non residential') return { group: USE_GROUPS.notStated, sub: 'Non-residential, use not stated' }
  return { group: USE_GROUPS.notStated, sub: 'Not recorded' }
}

// ---- the filters "Category group", "Category type" and "Finish" of the DSS analysis ----
export const CATEGORY_GROUPS = { ...USE_GROUPS, utilities: 'Utilities', publicLand: 'Public land' }

const PUBLIC_LAND_KINDS = {
  park: 'Parks', 'green-belt': 'Green belt', institutional: 'Schools and institutions', utility: 'Utilities',
  road: 'Roads', 'railway-land': 'Railway land', water: 'Water bodies', village: 'Village land', reserved: 'Reserved land',
}
// when the database gave no nature, the words of the category are read
const PUBLIC_LAND_TEXT = [
  [/\bparks?\b|garden|playground/, 'Parks'],
  [/green/, 'Green belt'],
  [/school|college|institution/, 'Schools and institutions'],
  [/road|rasta|paving/, 'Roads'],
  [/railway/, 'Railway land'],
  [/pond|water|talab/, 'Water bodies'],
]

export function publicLandKind({ nature, category } = {}) {
  const key = String(nature ?? '').trim().toLowerCase()
  if (PUBLIC_LAND_KINDS[key]) return PUBLIC_LAND_KINDS[key]
  const c = text(category)
  for (const [pattern, kind] of PUBLIC_LAND_TEXT) if (pattern.test(c)) return kind
  return 'Other public land'
}

// Institutional public land (nature 'institutional', 150 plots) is one bucket in the database. Its category text says what it is:
// school, nursing home, police line, community centre... Read in this order (a nursing home is not a school).
const INSTITUTIONAL_KINDS = [
  [/nursing|health|trauma|hospital|dispensary/, 'Health (nursing homes, health centres)'],
  [/school|nurs(a)?(e)?ry|nur\b|college|university|institute|ibnstitute|management/, 'Schools and colleges'],
  [/police|fire|home guard|seema|chauki|inspection|post office|office|walmi|parishad/, 'Police, fire and offices'],
  [/community|facilit|hall|convention|shauch|heritage|housing society|club/, 'Community centres and convention'],
]
export function institutionalKind({ category, landuse } = {}) {
  const c = `${text(category)} ${text(landuse)}`
  for (const [pattern, kind] of INSTITUTIONAL_KINDS) if (pattern.test(c)) return kind
  return 'Institutional (kind not stated)'
}

// Semi-finished (SFS) or Premium house, read from the category text. Both written: semi-finished is reported.
export function plotFinish(category) {
  const c = text(category)
  if (/sfs|s\.f\.s|semi fin/.test(c)) return 'Semi-finished'
  if (/premium|pre housing|diamond|pearl|platinum/.test(c)) return 'Premium'
  return null
}

// one plot -> { category_group, category_type, finish }; row is a layout record (raw column names)
export function derivePlotCategory(row = {}) {
  if (row.counts_as_property === false || row.counts_as_property === 'false') {
    return { category_group: CATEGORY_GROUPS.publicLand, category_type: publicLandKind({ nature: row.nature, category: row.category }), finish: null }
  }
  const { group, sub } = classifyPlotUse({
    category: row.category, landuse: row.landusenam, propertyType: row.property_t, inferred: row.property_type_inferred, segment: row.housing_segment,
  })
  let categoryGroup = group
  let type = sub
  if (group === USE_GROUPS.notStated && (sub === UTILITY_SUB || sub === PARK_SUB)) categoryGroup = CATEGORY_GROUPS.utilities
  if (group === USE_GROUPS.residential) {
    if (sub === 'Residential plots') type = 'Plot (no house)'
    else if (!SEGMENTS.has(sub)) type = 'House - group not stated'
  }
  return { category_group: categoryGroup, category_type: type, finish: group === USE_GROUPS.residential ? plotFinish(row.category) : null }
}

// Rows of the layout summary come grouped by category text (many variants). This clubs them: each row gets use_group and sub_use,
// and rows that now share every value are added together, so the summary stays small. Public land (counts_as_property = false)
// has no use: it is not a property.
const KEY_FIELDS = ['scheme', 'sector', 'property_t', 'status', 'counts_as_property', 'nature', 'property_type_inferred', 'main_road_width_m']

export function aggregateByUse(rows) {
  const merged = new Map()
  for (const row of rows) {
    const { category, landuse, housing_segment: segment, plot_count: plots, area_ha: area, ...rest } = row
    // the kind of institutional public land (school, health, police...): public land otherwise shows by nature
    const publicKind = rest.counts_as_property === false && String(rest.nature ?? '').toLowerCase() === 'institutional' ? institutionalKind({ category, landuse }) : null
    const use = rest.counts_as_property === false
      ? { group: null, sub: null }
      : classifyPlotUse({ category, landuse, propertyType: rest.property_t, inferred: rest.property_type_inferred, segment })
    const key = JSON.stringify([...KEY_FIELDS.map((field) => rest[field] ?? null), use.group, use.sub, publicKind])
    const total = merged.get(key) ?? { ...rest, use_group: use.group, sub_use: use.sub, public_kind: publicKind, plot_count: 0, area_ha: 0 }
    total.plot_count += Number(plots ?? 0)
    total.area_ha += Number(area ?? 0)
    merged.set(key, total)
  }
  return [...merged.values()]
}
