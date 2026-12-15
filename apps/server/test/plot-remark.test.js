import assert from 'node:assert/strict'
import { test } from 'node:test'

// the database settings the repository needs are only checked when it is loaded
process.env.DB_HOST = process.env.DB_HOST || 'localhost'
process.env.DB_NAME = process.env.DB_NAME || 'test'
process.env.DB_USER = process.env.DB_USER || 'test'
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'test'
const { getPlotRemark } = await import('../src/repositories/layout.repository.js')
const { pool } = await import('../src/config/db.js')

test('the plot remark takes a whole number only (the value is a bound parameter, never text in the query)', async () => {
  for (const bad of ['', 'abc', '1;drop table x', '12.5', null, undefined, '1234567890123']) {
    await assert.rejects(getPlotRemark(bad), (error) => error.status === 400, String(bad))
  }
})

test('a plot with a remark returns it, a plot without one returns null, and a missing table returns null', async () => {
  const original = pool.query
  try {
    pool.query = async (sql, params) => {
      assert.match(sql, /plot_gid = \$1/)
      assert.deepEqual(params, [7])
      return { rows: [{ remark_code: 'dispute', remark_label: 'Dispute reported', remark_raw: 'x', point_count: '2' }] }
    }
    assert.deepEqual(await getPlotRemark('7'), { code: 'dispute', label: 'Dispute reported', text: 'x', points: 2 })
    pool.query = async () => ({ rows: [] })
    assert.equal(await getPlotRemark(7), null)
    pool.query = async () => { throw new Error('relation does not exist') }
    assert.equal(await getPlotRemark(7), null)
  } finally {
    pool.query = original
  }
})
