import { pool } from '../config/db.js'
import { aggregateByUse } from '../utils/plotUse.js'

function quoteIdentifier(identifier) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
    throw new Error(`Invalid PostgreSQL identifier: ${identifier}`)
  }
  return `"${identifier}"`
}

function qualifiedTable(schema, table) {
  return `${quoteIdentifier(schema)}.${quoteIdentifier(table)}`
}

const layoutTable = qualifiedTable(
  process.env.LAYOUT_SCHEMA || 'lucknow',
  process.env.LAYOUT_TABLE || 'vrindavan_layout',
)
const schemeColumn = quoteIdentifier(process.env.LAYOUT_SCHEME_FIELD || 'scheme')
const sectorColumn = quoteIdentifier(process.env.LAYOUT_SECTOR_FIELD || 'sector')
const plotColumn = quoteIdentifier(process.env.LAYOUT_PLOT_FIELD || 'plot_no_')
const geometryColumn = quoteIdentifier(process.env.LAYOUT_GEOMETRY_FIELD || 'geom')

// ---- the shapes of the plots of one status, for the map ----
// The map server (WFS, GeoJSON) rounds every coordinate to 4 decimals (about 10 m): small plots collapse into triangles. These shapes come
// from the database with 6 decimals (about 0.1 m). Read only.
const statusColumn = quoteIdentifier(process.env.LAYOUT_STATUS_FIELD || 'status')
const typeColumn = quoteIdentifier(process.env.LAYOUT_PROPERTY_TYPE_FIELD || 'property_t')
export const STATUS_PLOT_FILTERS = {
  Alloted: `LOWER(BTRIM(${statusColumn}::text)) = 'alloted'`,
  Vacant: `LOWER(BTRIM(${statusColumn}::text)) = 'vacant'`,
  'Status not recorded': `(${statusColumn} IS NULL OR BTRIM(${statusColumn}::text) = '' OR LOWER(BTRIM(${statusColumn}::text)) = 'null')`,
  'Other status': `(BTRIM(${statusColumn}::text) <> '' AND LOWER(BTRIM(${statusColumn}::text)) NOT IN ('alloted', 'vacant', 'null'))`,
}

// a road width choice: '<9', '>=24' or '9..12' (the lower width is included, the upper one is not)
export function parseRoadWidth(value) {
  let match = /^(>=|<)(\d+(?:\.\d+)?)$/.exec(value)
  if (match) return match[1] === '>=' ? { min: Number(match[2]), max: null } : { min: null, max: Number(match[2]) }
  match = /^(\d+(?:\.\d+)?)\.\.(\d+(?:\.\d+)?)$/.exec(value)
  return match ? { min: Number(match[1]), max: Number(match[2]) } : null
}

// params: { status, schemes (array | null = all), unspecifiedScheme, sectors (array | null = all), roadWidth }
// -> { text, values }; every value goes in as a parameter, nothing from the request is put into the text
export function buildStatusPlotsQuery({ status = '', schemes = null, unspecifiedScheme = false, sectors = null, roadWidth = '' } = {}) {
  const where = ['counts_as_property IS NOT FALSE']
  const values = []
  const add = (value) => { values.push(value); return `$${values.length}` }
  if (status) {
    if (!STATUS_PLOT_FILTERS[status]) throw Object.assign(new Error(`Unknown status "${status}".`), { status: 400 })
    where.push(STATUS_PLOT_FILTERS[status])
  }
  if (schemes) {
    const unspecified = `(${schemeColumn} IS NULL OR ${schemeColumn}::text = '')`
    where.push(schemes.length ? `(${schemeColumn}::text = ANY(${add(schemes)}::text[])${unspecifiedScheme ? ` OR ${unspecified}` : ''})` : unspecifiedScheme ? unspecified : 'FALSE')
  }
  if (sectors) where.push(sectors.length ? `${sectorColumn}::text = ANY(${add(sectors)}::text[])` : 'FALSE')
  if (roadWidth) {
    const range = parseRoadWidth(roadWidth)
    if (!range) throw Object.assign(new Error('Unknown road width choice.'), { status: 400 })
    if (range.min != null) where.push(`main_road_width_m >= ${add(range.min)}`)
    if (range.max != null) where.push(`main_road_width_m < ${add(range.max)}`)
  }
  return {
    text: `SELECT ${typeColumn}::text AS property_t, nature::text AS nature, ST_AsGeoJSON(ST_Transform(${geometryColumn}, 4326), 6) AS geometry
           FROM ${layoutTable}
           WHERE ${where.join(' AND ')}`,
    values,
  }
}

const statusPlotsCache = new Map()
const STATUS_PLOTS_CACHE_MS = 60_000
// The field team's inspection remark of ONE plot (db/field-remarks.sql), for the plot's click popup outside the Analysis. Read only; null when the plot
// has none or the remark table is not there.
const remarkSummaryTable = qualifiedTable(process.env.REMARK_SCHEMA || 'lucknow', process.env.REMARK_SUMMARY_TABLE || 'vrindavan_field_summary')
export async function getPlotRemark(gid) {
  if (!/^[0-9]{1,9}$/.test(String(gid ?? ''))) throw Object.assign(new Error('gid must be a whole number.'), { status: 400 })
  try {
    const { rows } = await pool.query(
      `SELECT remark_code, remark_label, remark_raw, point_count FROM ${remarkSummaryTable} WHERE plot_gid = $1`, [Number(gid)])
    const row = rows[0]
    return row ? { code: row.remark_code, label: row.remark_label, text: row.remark_raw, points: Number(row.point_count) } : null
  } catch {
    return null
  }
}

// The amenities of the Yojana (db/amenities.sql): a small list (about a hundred points), read once and kept for ten minutes. Read only; if the table is
// not there the map simply has no amenities.
const amenitiesTable = qualifiedTable(process.env.AMENITIES_SCHEMA || 'lucknow', process.env.AMENITIES_TABLE || 'vrindavan_amenities')
let amenitiesCache = { at: 0, body: null }
export async function getAmenities() {
  if (amenitiesCache.body && Date.now() - amenitiesCache.at < 10 * 60_000) return amenitiesCache.body
  let rows = []
  try {
    ;({ rows } = await pool.query(
      `SELECT gid, category, name, address, phone, source, ST_X(geom) AS lon, ST_Y(geom) AS lat FROM ${amenitiesTable} ORDER BY category, name, gid`))
  } catch {
    rows = []
  }
  const body = {
    type: 'FeatureCollection',
    features: rows.map((row) => ({
      type: 'Feature',
      id: row.gid,
      geometry: { type: 'Point', coordinates: [Number(row.lon), Number(row.lat)] },
      properties: { category: row.category, name: row.name, address: row.address, phone: row.phone, source: row.source },
    })),
  }
  amenitiesCache = { at: Date.now(), body }
  return body
}

export async function getStatusPlots(params) {
  const { text, values } = buildStatusPlotsQuery(params)
  const key = JSON.stringify([text, values])
  const cached = statusPlotsCache.get(key)
  if (cached && Date.now() - cached.at < STATUS_PLOTS_CACHE_MS) return cached.body
  const { rows } = await pool.query(text, values)
  // the geometry text comes from PostGIS as it is; only the two small properties are encoded here
  const body = `{"type":"FeatureCollection","features":[${rows.map((row) => `{"type":"Feature","geometry":${row.geometry},"properties":${JSON.stringify({ property_t: row.property_t, nature: row.nature })}}`).join(',')}]}`
  if (statusPlotsCache.size >= 12) statusPlotsCache.delete(statusPlotsCache.keys().next().value)
  statusPlotsCache.set(key, { at: Date.now(), body })
  return body
}

export async function checkDatabaseConnection() {
  // reads the layout table and uses PostGIS exactly as the chart does
  await pool.query(`SELECT ST_Area(ST_Transform(${geometryColumn}, 4326)::geography) FROM ${layoutTable} LIMIT 1`)
}

export async function getDistinctLayoutValues(column, values = []) {
  const result = await pool.query(
    `SELECT DISTINCT BTRIM(${column}::text) AS value
     FROM ${layoutTable}
     WHERE NULLIF(BTRIM(${column}::text), '') IS NOT NULL
       AND (${values.length === 0 ? 'TRUE' : `BTRIM(${schemeColumn}::text) = $1`})
       ${values.length > 1 ? `AND BTRIM(${sectorColumn}::text) = $2` : ''}
     ORDER BY value`,
    values,
  )

  return result.rows
    .map(({ value }) => String(value).trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
}

export async function findLayoutFeatures(scheme, sector, plot) {
  const result = await pool.query(
    `SELECT ${schemeColumn}::text AS scheme,
            ${sectorColumn}::text AS sector,
            ${plotColumn}::text AS plot,
            ST_AsGeoJSON(ST_Transform(${geometryColumn}, 4326)) AS geometry
     FROM ${layoutTable}
     WHERE BTRIM(${schemeColumn}::text) = $1
       AND BTRIM(${sectorColumn}::text) = $2
       AND BTRIM(${plotColumn}::text) = $3
     LIMIT 100`,
    [scheme, sector, plot],
  )

  return result.rows
}

export const layoutColumns = {
  scheme: schemeColumn,
  sector: sectorColumn,
  plot: plotColumn,
}

// Return totals only; plot geometry stays inside PostgreSQL.
// The totals only change when data is loaded, but computing them scans the whole table: keep the answer for 60 s.
const CHART_CACHE_MS = 60_000
let chartCache = { at: 0, rows: null }
let chartRequest = null

// Land use of the Vrindavan sectors: hectares and block count per class (the Land use layer's own chart).
const landuseTable = qualifiedTable(process.env.LAYOUT_SCHEMA || 'lucknow', process.env.LANDUSE_TABLE || 'vrindavan_landuse')
let landuseCache = { at: 0, rows: null }

export async function getLanduseChartData() {
  if (landuseCache.rows && Date.now() - landuseCache.at < CHART_CACHE_MS) return landuseCache.rows
  const result = await pool.query(
    `SELECT NULLIF(BTRIM(landuse), '') AS landuse,
            COUNT(*)::integer AS block_count,
            COALESCE(SUM(area_ha), 0) AS area_ha
     FROM ${landuseTable}
     GROUP BY 1
     ORDER BY area_ha DESC`,
  )
  const rows = result.rows.map((row) => ({ ...row, area_ha: Number(row.area_ha) }))
  landuseCache = { at: Date.now(), rows }
  return rows
}

export async function getLayoutChartData() {
  if (chartCache.rows && Date.now() - chartCache.at < CHART_CACHE_MS) return chartCache.rows
  if (chartRequest) return chartRequest
  const typeColumn = quoteIdentifier(process.env.LAYOUT_PROPERTY_TYPE_FIELD || 'property_t')
  const statusColumn = quoteIdentifier(process.env.LAYOUT_STATUS_FIELD || 'status')
  chartRequest = pool.query(
    `SELECT ${schemeColumn}::text AS scheme,
            ${sectorColumn}::text AS sector,
            ${typeColumn}::text AS property_t,
            ${statusColumn}::text AS status,
            counts_as_property,   -- false for public land (parks, schools, roads...): drawn on the map, not counted as property
            nature,
            property_type_inferred,
            main_road_width_m::float AS main_road_width_m, -- width of the road the plot lies on (db/road-access.sql)
            -- the text the plot's use is read from; clubbed into use_group / sub_use below (utils/plotUse.js). Public land has no use.
            -- institutional public land keeps its text: it says whether the plot is a school, a nursing home, a police line...
            CASE WHEN counts_as_property IS FALSE AND nature IS DISTINCT FROM 'institutional' THEN NULL ELSE NULLIF(BTRIM(category), '') END AS category,
            CASE WHEN counts_as_property IS FALSE AND nature IS DISTINCT FROM 'institutional' THEN NULL ELSE NULLIF(BTRIM(landusenam), '') END AS landuse,
            CASE WHEN counts_as_property IS FALSE THEN NULL ELSE housing_segment END AS housing_segment,
            COUNT(*)::integer AS plot_count,
            COALESCE(SUM(ST_Area(ST_Transform(${geometryColumn}, 4326)::geography)), 0)
              / 10000.0 AS area_ha
     FROM ${layoutTable}
     GROUP BY 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11`,
  ).then((result) => {
    const rows = aggregateByUse(result.rows.map((row) => ({ ...row, area_ha: Number(row.area_ha) })))
    chartCache = { at: Date.now(), rows }
    return rows
  }).finally(() => {
    chartRequest = null
  })
  return chartRequest
}
