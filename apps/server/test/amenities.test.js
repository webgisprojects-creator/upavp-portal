import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.DB_HOST = process.env.DB_HOST || 'localhost'
process.env.DB_NAME = process.env.DB_NAME || 'test'
process.env.DB_USER = process.env.DB_USER || 'test'
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'test'
const { getAmenities } = await import('../src/repositories/layout.repository.js')
const { pool } = await import('../src/config/db.js')

test('the amenities come as GeoJSON points with what the popup needs, and are kept for a while', async () => {
  const original = pool.query
  let calls = 0
  try {
    pool.query = async () => { calls += 1; return { rows: [{ gid: 1, category: 'Education', name: 'A School', address: 'Sector 5', phone: null, source: 'DB', lon: '80.95', lat: '26.76' }] } }
    const body = await getAmenities()
    assert.equal(body.type, 'FeatureCollection')
    assert.deepEqual(body.features[0].geometry, { type: 'Point', coordinates: [80.95, 26.76] })
    assert.deepEqual(body.features[0].properties, { category: 'Education', name: 'A School', address: 'Sector 5', phone: null, source: 'DB' })
    assert.equal(await getAmenities(), body)       // the second call is the kept copy
    assert.equal(calls, 1)
  } finally {
    pool.query = original
  }
})
