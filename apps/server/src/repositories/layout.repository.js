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
            CASE WHEN counts_as_property IS FALSE THEN NULL ELSE NULLIF(BTRIM(category), '') END AS category,
            CASE WHEN counts_as_property IS FALSE THEN NULL ELSE NULLIF(BTRIM(landusenam), '') END AS landuse,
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
