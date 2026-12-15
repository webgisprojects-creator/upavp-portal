import assert from 'node:assert/strict'
import { test } from 'node:test'

// the repository needs database settings to be loaded (a pool is only made, nothing connects): harmless values, as in the other tests
for (const [key, value] of Object.entries({ DB_HOST: '127.0.0.1', DB_NAME: 'upavp_test', DB_USER: 'upavp_test', DB_PASSWORD: 'upavp_test' })) {
  if (!process.env[key]) process.env[key] = value
}
const { STATUS_PLOT_FILTERS, buildStatusPlotsQuery, parseRoadWidth } = await import('../src/repositories/layout.repository.js')

test('the four statuses of the chart each have a filter, the same words as the map filter', () => {
  assert.deepEqual(Object.keys(STATUS_PLOT_FILTERS), ['Alloted', 'Vacant', 'Status not recorded', 'Other status'])
})

test('a status and a scope become parameters, never text', () => {
  const { text, values } = buildStatusPlotsQuery({ status: 'Alloted', schemes: ["x'; DROP TABLE a;--", 'B'], unspecifiedScheme: true, sectors: ['Sector 5'], roadWidth: '9..12' })
  assert.deepEqual(values, [["x'; DROP TABLE a;--", 'B'], ['Sector 5'], 9, 12])
  assert.ok(!text.includes('DROP'))
  assert.match(text, /ST_AsGeoJSON\(.*, 6\)/) // six decimals, not the four of the map server
  assert.match(text, /counts_as_property IS NOT FALSE/)
  assert.match(text, /= ANY\(\$1::text\[\]\)/)
  assert.match(text, /main_road_width_m >= \$3 AND main_road_width_m < \$4/)
})

test('no scope means every plot of the status; an empty choice means none', () => {
  assert.deepEqual(buildStatusPlotsQuery({ status: 'Vacant' }).values, [])
  assert.match(buildStatusPlotsQuery({ schemes: [] }).text, /(?<!NOT )FALSE/)
  assert.match(buildStatusPlotsQuery({ sectors: [] }).text, /(?<!NOT )FALSE/)
  assert.doesNotMatch(buildStatusPlotsQuery({ schemes: [], unspecifiedScheme: true }).text, /(?<!NOT )FALSE/)
})

test('an unknown status or road width is refused', () => {
  assert.throws(() => buildStatusPlotsQuery({ status: 'Public land' }), /Unknown status/)
  assert.throws(() => buildStatusPlotsQuery({ roadWidth: "x; DROP" }), /road width/)
})

test('road width choices read like the dashboard reads them', () => {
  assert.deepEqual(parseRoadWidth('<9'), { min: null, max: 9 })
  assert.deepEqual(parseRoadWidth('>=24'), { min: 24, max: null })
  assert.deepEqual(parseRoadWidth('12..18'), { min: 12, max: 18 })
  assert.equal(parseRoadWidth('nonsense'), null)
})
