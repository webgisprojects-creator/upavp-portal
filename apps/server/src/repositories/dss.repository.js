import { pool } from '../config/db.js'

function quoteIdentifier(identifier) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
    throw new Error(`Invalid PostgreSQL identifier: ${identifier}`)
  }
  return `"${identifier}"`
}

function qualifiedTable(schema, table) {
  return `${quoteIdentifier(schema)}.${quoteIdentifier(table)}`
}

const table = qualifiedTable(
  process.env.LAYOUT_SCHEMA || 'lucknow',
  process.env.LAYOUT_TABLE || 'vrindavan_layout',
)

const columns = {
  id: quoteIdentifier(process.env.LAYOUT_ID_FIELD || 'gid'),
  propertyNumber: quoteIdentifier(process.env.LAYOUT_PROPERTY_NUMBER_FIELD || 'plot_no_'),
  scheme: quoteIdentifier(process.env.LAYOUT_SCHEME_FIELD || 'scheme'),
  sector: quoteIdentifier(process.env.LAYOUT_SECTOR_FIELD || 'sector'),
  category: quoteIdentifier(process.env.LAYOUT_CATEGORY_FIELD || 'category'),
  category1: quoteIdentifier(process.env.LAYOUT_CATEGORY_1_FIELD || 'category_1'),
  landUse: quoteIdentifier(process.env.LAYOUT_LAND_USE_FIELD || 'landusenam'),
  propertyId: quoteIdentifier(process.env.LAYOUT_PROPERTY_ID_FIELD || 'property_n'),
  uniquePropertyId: quoteIdentifier(process.env.LAYOUT_UNIQUE_PROPERTY_FIELD || 'uniqueprop'),
  enclaveA: quoteIdentifier(process.env.LAYOUT_ENCLAVE_A_FIELD || 'enclavena'),
  enclaveName: quoteIdentifier(process.env.LAYOUT_ENCLAVE_NAME_FIELD || 'enclavenam'),
  propertyType: quoteIdentifier(process.env.LAYOUT_PROPERTYT_FIELD || 'propertyt'),
  propertyTypeLegacy: quoteIdentifier(process.env.LAYOUT_PROPERTY_T_FIELD || 'property_t'),
  propertyCost: quoteIdentifier(process.env.LAYOUT_PROPERTY_COST_FIELD || 'propertyco'),
  paidAmount: quoteIdentifier(process.env.LAYOUT_PAID_AMOUNT_FIELD || 'paidamount'),
  layoutArea: quoteIdentifier(process.env.LAYOUT_AREA_TEXT_FIELD || 'area'),
  status: quoteIdentifier(process.env.LAYOUT_STATUS_FIELD || 'status'),
  geometry: quoteIdentifier(process.env.LAYOUT_GEOMETRY_FIELD || 'geom'),
  sourceArea: quoteIdentifier(process.env.LAYOUT_AREA_FIELD || 'area_sq_m'),
}

let recordsCache = { at: 0, rows: null }
let recordsRequest = null
const RECORD_CACHE_MS = 5 * 60_000
const SELECTION_EXTENT_CACHE_MS = 5 * 60_000
const MAX_SELECTION_EXTENT_CACHE_ENTRIES = 12
const selectionExtentCache = new Map()
const selectionExtentRequests = new Map()
const mapFeatureRequests = new Map()

function selectRawColumns() {
  return `${columns.id}::text AS gid,
          ${columns.propertyNumber}::text AS plot_no_,
          ${columns.scheme}::text AS scheme,
          ${columns.sector}::text AS sector,
          ${columns.category}::text AS category,
          ${columns.category1}::text AS category_1,
          ${columns.landUse}::text AS landusenam,
          ${columns.propertyId}::text AS property_n,
          ${columns.uniquePropertyId}::text AS uniqueprop,
          ${columns.enclaveA}::text AS enclavena,
          ${columns.enclaveName}::text AS enclavenam,
          ${columns.propertyTypeLegacy}::text AS property_t,
          ${columns.propertyType}::text AS propertyt,
          ${columns.propertyCost}::text AS propertyco,
          ${columns.paidAmount}::text AS paidamount,
          ${columns.layoutArea}::text AS area,
          ${columns.sourceArea}::text AS area_sq_m,
          ${columns.status}::text AS status,
          housing_segment::text AS housing_segment,
          blockname::text AS blockname,
          main_road_width_m::text AS main_road_width_m,
          plot_area_m2::text AS plot_area_m2,
          nature::text AS nature,
          counts_as_property::text AS counts_as_property,
          ${columns.sourceArea}::double precision AS source_area_sq_m`
}

// The road width of a plot (the widest road within 6 m, db/road-access.sql) was only measured for property plots: a school site, a park or a
// utility had none, so every road width choice left them out (not counted, not coloured). Until the database measures them too
// (db/road-access.sql and refresh_derived() now do), they are measured here, the same way, from the roads layer. Read only.
const roadsTable = qualifiedTable(process.env.ROADS_SCHEMA || 'lucknow', process.env.ROADS_TABLE || 'vrindavan_roads')
async function fillPublicLandRoadWidths(rows) {
  const unmeasured = rows.filter((row) => row.counts_as_property === 'false' && (row.main_road_width_m == null || row.main_road_width_m === ''))
  if (!unmeasured.length) return
  try {
    const { rows: widths } = await pool.query(
      `SELECT p.${columns.id}::bigint AS id, x.w
       FROM ${table} p
       JOIN LATERAL (
         SELECT MAX((regexp_match(r.row_label, '^([0-9.]+)M'))[1]::numeric) AS w
         FROM ${roadsTable} r
         WHERE r.row_label ~ '^[0-9.]+M' AND r.geom && ST_Expand(p.${columns.geometry}, 0.0003)
           AND ST_DWithin(ST_Transform(r.geom, 32644), ST_Transform(p.${columns.geometry}, 32644), 6)
       ) x ON x.w IS NOT NULL
       WHERE p.counts_as_property IS FALSE AND p.main_road_width_m IS NULL`,
    )
    const byId = new Map(widths.map(({ id, w }) => [Number(id), String(w)]))
    for (const row of unmeasured) {
      const width = byId.get(Number(row.gid))
      if (width != null) row.main_road_width_m = width
    }
  } catch {
    // without it the public land simply has no road width, as before
  }
}

// The field team's inspection remarks, one row per plot (db/field-remarks.sql). Read only. If the table is not there (an older database) the plots simply have no remark.
const remarkTable = qualifiedTable(process.env.REMARK_SCHEMA || 'lucknow', process.env.REMARK_SUMMARY_TABLE || 'vrindavan_field_summary')
async function attachFieldRemarks(rows) {
  try {
    const { rows: remarks } = await pool.query(
      `SELECT plot_gid::text AS gid, remark_code, remark_label, remark_raw, point_count::text AS point_count,
              dispute_reported::text AS dispute_reported, layout_mismatch_reported::text AS layout_mismatch_reported FROM ${remarkTable}`)
    const byGid = new Map(remarks.map((remark) => [remark.gid, remark]))
    for (const row of rows) {
      const remark = byGid.get(row.gid)
      if (!remark) continue
      row.field_remark_code = remark.remark_code
      row.field_remark_label = remark.remark_label
      row.field_remark_raw = remark.remark_raw
      row.field_remark_points = remark.point_count
      row.dispute_reported = remark.dispute_reported
      row.layout_mismatch_reported = remark.layout_mismatch_reported
    }
  } catch {
    // no remark table: no remarks
  }
}

export async function getDssLayoutRecords() {
  if (recordsCache.rows && Date.now() - recordsCache.at < RECORD_CACHE_MS) return recordsCache.rows
  if (recordsRequest) return recordsRequest
  recordsRequest = pool.query(
    `SELECT ${selectRawColumns()}
     FROM ${table}
     ORDER BY ${table}.${columns.id}`, // the table column (a number), not the text copy of the same name
  ).then(async (result) => {
    await fillPublicLandRoadWidths(result.rows)
    await attachFieldRemarks(result.rows)
    recordsCache = { at: Date.now(), rows: result.rows }
    return result.rows
  }).finally(() => {
    recordsRequest = null
  })
  return recordsRequest
}

export async function getDssSelectionExtent(ids) {
  if (!ids.length) return null
  const cacheKey = ids.join(',')
  const cached = selectionExtentCache.get(cacheKey)
  if (cached && Date.now() - cached.at < SELECTION_EXTENT_CACHE_MS) return cached.extent
  if (cached) selectionExtentCache.delete(cacheKey)
  if (selectionExtentRequests.has(cacheKey)) return selectionExtentRequests.get(cacheKey)

  const request = pool.query(
    `SELECT ST_XMin(extent)::double precision AS min_x,
            ST_YMin(extent)::double precision AS min_y,
            ST_XMax(extent)::double precision AS max_x,
            ST_YMax(extent)::double precision AS max_y
     FROM (
       SELECT ST_Extent(ST_Transform(${columns.geometry}, 4326)) AS extent
       FROM ${table}
       WHERE ${columns.id} = ANY($1::bigint[])
         AND ${columns.geometry} IS NOT NULL
         AND NOT ST_IsEmpty(${columns.geometry})
     ) selected`,
    [ids],
  ).then((result) => {
    const row = result.rows[0]
    const extent = !row || row.min_x == null || row.min_y == null || row.max_x == null || row.max_y == null
      ? null
      : [row.min_x, row.min_y, row.max_x, row.max_y].map(Number)

    selectionExtentCache.set(cacheKey, { at: Date.now(), extent })
    if (selectionExtentCache.size > MAX_SELECTION_EXTENT_CACHE_ENTRIES) {
      selectionExtentCache.delete(selectionExtentCache.keys().next().value)
    }
    return extent
  }).finally(() => {
    selectionExtentRequests.delete(cacheKey)
  })
  selectionExtentRequests.set(cacheKey, request)
  return request
}

export async function getDssMapFeatures(ids, bbox = null, simplifyToleranceMeters = 0) {
  if (!ids.length) return []
  const requestKey = JSON.stringify([ids, bbox, simplifyToleranceMeters])
  if (mapFeatureRequests.has(requestKey)) return mapFeatureRequests.get(requestKey)

  const candidateEnvelope = `ST_Transform(ST_MakeEnvelope($2, $3, $4, $5, 4326), ST_SRID(${columns.geometry}))`
  const selectedEnvelope = `ST_Transform(ST_MakeEnvelope($2, $3, $4, $5, 4326), ST_SRID(valid_geometry))`
  const bboxClause = bbox
    ? `AND ${columns.geometry} && ${candidateEnvelope}`
    : ''
  const intersectsClause = bbox
    ? `WHERE ST_Intersects(valid_geometry, ${selectedEnvelope})`
    : ''
  const toleranceParameter = bbox ? '$6' : '$2'
  const values = bbox ? [ids, ...bbox, simplifyToleranceMeters] : [ids, simplifyToleranceMeters]
  const request = pool.query(
    `WITH candidates AS MATERIALIZED (
       SELECT ${columns.id}::text AS gid,
              ${columns.geometry} AS source_geometry
       FROM ${table}
       WHERE ${columns.id} = ANY($1::bigint[])
         AND ${columns.geometry} IS NOT NULL
         AND NOT ST_IsEmpty(${columns.geometry})
         ${bboxClause}
     ),
     valid_candidates AS MATERIALIZED (
       SELECT gid,
              ST_MakeValid(source_geometry) AS valid_geometry
       FROM candidates
     ),
     selected AS MATERIALIZED (
       SELECT gid,
              ST_Transform(valid_geometry, 3857) AS geometry
       FROM valid_candidates
       ${intersectsClause}
     ),
     simplified AS MATERIALIZED (
       SELECT gid,
              geometry,
              ST_SimplifyPreserveTopology(geometry, ${toleranceParameter}::double precision) AS simplified_geometry
       FROM selected
     )
     SELECT gid,
            ST_AsGeoJSON(ST_Transform(
              CASE
                WHEN ${toleranceParameter}::double precision > 0 AND NOT ST_IsEmpty(simplified_geometry)
                  THEN simplified_geometry
                ELSE geometry
              END,
              4326
            )) AS geometry
     FROM simplified
     ORDER BY gid`,
    values,
  ).then((result) => result.rows).finally(() => {
    mapFeatureRequests.delete(requestKey)
  })
  mapFeatureRequests.set(requestKey, request)
  return request
}
