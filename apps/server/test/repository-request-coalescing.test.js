import assert from 'node:assert/strict'
import test from 'node:test'

for (const [key, value] of Object.entries({
  DB_HOST: '127.0.0.1',
  DB_NAME: 'upavp_test',
  DB_USER: 'upavp_test',
  DB_PASSWORD: 'upavp_test',
})) {
  if (!process.env[key]) process.env[key] = value
}

const { pool } = await import('../src/config/db.js')
const {
  getDssLayoutRecords,
  getDssMapFeatures,
  getDssSelectionExtent,
} = await import('../src/repositories/dss.repository.js')
const { getLayoutChartData } = await import('../src/repositories/layout.repository.js')

test('coalesces and caches repeated DSS repository reads and retries after failure', async () => {
  const originalQuery = pool.query
  let dssCalls = 0
  let chartCalls = 0
  let extentCalls = 0
  let mapCalls = 0
  let mapSql = ''

  pool.query = async (sql) => {
    if (sql.includes('GROUP BY 1, 2, 3, 4')) {
      chartCalls += 1
      await new Promise((resolve) => setTimeout(resolve, 20))
      return { rows: [{ scheme: 'scheme', sector: 'sector', area_ha: '1.5' }] }
    }
    if (sql.includes('ST_Extent(')) {
      extentCalls += 1
      await new Promise((resolve) => setTimeout(resolve, 20))
      return { rows: [{ min_x: '80', min_y: '26', max_x: '81', max_y: '27' }] }
    }
    if (sql.includes('WITH candidates AS MATERIALIZED')) {
      mapCalls += 1
      mapSql = sql
      await new Promise((resolve) => setTimeout(resolve, 20))
      return { rows: [{ gid: '900001', geometry: '{"type":"Point","coordinates":[80,26]}' }] }
    }

    if (sql.includes('vrindavan_field_summary')) return { rows: [] } // the field remarks: read after the plots, not a plot read
    dssCalls += 1
    if (dssCalls === 1) throw new Error('temporary database error')
    await new Promise((resolve) => setTimeout(resolve, 20))
    return { rows: [{ gid: '1' }] }
  }

  try {
    await assert.rejects(getDssLayoutRecords(), /temporary database error/)

    const dssResults = await Promise.all(
      Array.from({ length: 8 }, () => getDssLayoutRecords()),
    )
    assert.equal(dssCalls, 2)
    assert.ok(dssResults.every((rows) => rows === dssResults[0]))
    assert.equal(await getDssLayoutRecords(), dssResults[0])
    assert.equal(dssCalls, 2)

    const chartResults = await Promise.all(
      Array.from({ length: 8 }, () => getLayoutChartData()),
    )
    assert.equal(chartCalls, 1)
    assert.ok(chartResults.every((rows) => rows === chartResults[0]))
    assert.equal(chartResults[0][0].area_ha, 1.5)

    const ids = [900001, 900002]
    const extentResults = await Promise.all(
      Array.from({ length: 8 }, () => getDssSelectionExtent(ids)),
    )
    assert.equal(extentCalls, 1)
    assert.ok(extentResults.every((extent) => extent === extentResults[0]))
    assert.deepEqual(extentResults[0], [80, 26, 81, 27])
    assert.equal(await getDssSelectionExtent(ids), extentResults[0])
    assert.equal(extentCalls, 1)

    const mapResults = await Promise.all(
      Array.from({ length: 8 }, () => getDssMapFeatures(ids, [80, 26, 81, 27], 10)),
    )
    assert.equal(mapCalls, 1)
    assert.ok(mapResults.every((rows) => rows === mapResults[0]))
    assert.equal((mapSql.match(/ST_MakeValid/g) || []).length, 1)
    assert.match(mapSql, /ST_SRID\(valid_geometry\)/)
  } finally {
    pool.query = originalQuery
  }
})
