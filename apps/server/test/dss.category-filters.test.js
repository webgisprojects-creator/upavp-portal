import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDssService } from '../src/services/dss.service.js'

const PROPERTY_TOTAL = 18259
const PUBLIC_TOTAL = 938

// the same shape as the real layout: property plots with many spellings, and public land told apart by nature
const PROPERTY_SPELLINGS = [
  { category: 'E.W.S. 18/40 TYPE HOUSE' }, { category: 'S. F. S.  80 /122 TYPE HOUSE' }, { category: 'PLOTS OF 162 SQM' },
  { category: '31/63 TYPE HOUSE', landusenam: 'MIG HOUSE' }, { category: 'COMMERCIAL PLOT' }, { category: 'HOTEL PLOT' },
  { category: 'GROUP HOUSING' }, { category: 'HIGH SCHOOL PLOT' }, { category: 'MIXED LANDUSE' }, { category: 'TRANSFARMER' },
  { category: 'BLOCK' }, { category: null },
]
const NATURES = ['park', 'road', 'institutional', 'green-belt', null]

function syntheticRows() {
  const rows = []
  for (let i = 0; i < PROPERTY_TOTAL; i += 1) {
    rows.push({ gid: String(i + 1), plot_no_: String(i), scheme: 'Vrindavan', sector: `S${i % 3}`, status: 'Vacant', counts_as_property: 'true', ...PROPERTY_SPELLINGS[i % PROPERTY_SPELLINGS.length] })
  }
  for (let i = 0; i < PUBLIC_TOTAL; i += 1) {
    rows.push({ gid: String(PROPERTY_TOTAL + i + 1), plot_no_: null, scheme: 'Vrindavan', sector: `S${i % 3}`, status: null, counts_as_property: 'false', nature: NATURES[i % NATURES.length], category: null })
  }
  return rows
}

function createService(rows = syntheticRows()) {
  return createDssService({
    async getDssLayoutRecords() { return rows },
    async getDssSelectionExtent() { return null },
    async getDssMapFeatures() { return [] },
  })
}

const sum = (options) => options.reduce((total, { count }) => total + count, 0)

test('every plot is in exactly one Category group: 19,197 = 18,259 property + 938 public land', async () => {
  const options = await createService().getFilterOptions({ analysisId: 'layout-parcels', filters: {} })
  const groups = options.sourceValues.categoryGroup
  assert.equal(sum(groups), PROPERTY_TOTAL + PUBLIC_TOTAL)
  assert.equal(groups.find(({ value }) => value === 'Public land').count, PUBLIC_TOTAL)
  assert.equal(sum(groups.filter(({ value }) => value !== 'Public land')), PROPERTY_TOTAL)
  // every other filter of the same family adds up to the same total
  assert.equal(sum(options.sourceValues.categoryType), PROPERTY_TOTAL + PUBLIC_TOTAL)
  assert.equal(sum(options.sourceValues.finish), PROPERTY_TOTAL + PUBLIC_TOTAL)
  assert.ok(!groups.some(({ label }) => label === 'Not recorded'), 'every plot gets a group name')
})

test('Category type is nested under the chosen Category group, and Finish under both', async () => {
  const service = createService()
  const residential = await service.getFilterOptions({ analysisId: 'layout-parcels', filters: { categoryGroup: 'Residential' } })
  const types = residential.sourceValues.categoryType.map(({ value }) => value).sort()
  assert.deepEqual(types, ['EWS', 'House - group not stated', 'MIG', 'Plot (no house)'])
  assert.equal(sum(residential.sourceValues.categoryType), sum(residential.sourceValues.categoryGroup.filter(({ value }) => value === 'Residential')))
  assert.deepEqual(residential.sourceValues.finish.find(({ value }) => value === 'Semi-finished').count > 0, true)

  const publicLand = await service.getFilterOptions({ analysisId: 'layout-parcels', filters: { categoryGroup: 'Public land' } })
  assert.deepEqual(publicLand.sourceValues.categoryType.map(({ value }) => value).sort(), ['Green belt', 'Other public land', 'Parks', 'Roads', 'Schools and institutions'])

  // choosing a type narrows the groups the same way
  const hotel = await service.getFilterOptions({ analysisId: 'layout-parcels', filters: { categoryType: 'Hotel and resort' } })
  assert.deepEqual(hotel.sourceValues.categoryGroup.map(({ value }) => value), ['Commercial'])
})

test('the new filters narrow the plots of a query', async () => {
  const service = createService()
  const result = await service.query({ analysisId: 'layout-parcels', filters: { categoryGroup: 'Residential', finish: 'Semi-finished' } })
  const expected = Math.ceil((PROPERTY_TOTAL - 1) / PROPERTY_SPELLINGS.length) // the second spelling is the semi-finished house
  assert.equal(result.counts.sourceRecordCount, expected)
  const all = await service.query({ analysisId: 'layout-parcels', filters: {} })
  assert.equal(all.counts.sourceRecordCount, PROPERTY_TOTAL + PUBLIC_TOTAL)
})

test('the right panel counts public land too: status chart and scheme summary add up to every plot, the cards keep the split', async () => {
  const rows = [
    ...Array.from({ length: 5 }, (_, i) => ({ gid: String(i + 1), plot_no_: `P${i}`, scheme: 'Vrindavan', sector: 'S1', status: i < 3 ? 'Alloted' : 'Vacant', counts_as_property: 'true', category: 'COMMERCIAL PLOT' })),
    ...Array.from({ length: 2 }, (_, i) => ({ gid: String(10 + i), plot_no_: null, scheme: 'Vrindavan', sector: 'S1', status: null, counts_as_property: 'false', nature: 'park' })),
  ]
  const result = await createService(rows).query({ analysisId: 'layout-parcels', filters: {} })
  const status = result.charts.find(({ id }) => id === 'administrativeStatus')
  assert.equal(status.groups.reduce((total, { count }) => total + count, 0), 7)       // 5 property + 2 public land
  assert.equal(result.schemeSummary.reduce((total, { total: n }) => total + n, 0), 7)
  assert.equal(result.kpis.propertyParcelCount, 5)                                    // the cards keep the split
  assert.equal(result.kpis.publicLandParcelCount, 2)
})

test('the Housing group list has Group Housing as its own option, taken out of "Not recorded"', async () => {
  const row = (gid, props) => ({ gid: String(gid), plot_no_: `P${gid}`, scheme: 'V', sector: 'S1', status: 'Alloted', counts_as_property: 'true', ...props })
  const rows = [
    row(1, { category: 'E.W.S. 18/40 TYPE HOUSE', housing_segment: 'EWS' }),
    row(2, { category: 'GROUP HOUSING' }), row(3, { category: 'GROUP HOUSING' }),
    row(4, { category: 'COMMERCIAL PLOT' }),
  ]
  const options = await createService(rows).getFilterOptions({ analysisId: 'layout-parcels', filters: {} })
  const count = (label) => options.sourceValues.sourceHousingSegment.find((o) => o.label === label)?.count
  assert.equal(count('EWS'), 1)
  assert.equal(count('Group Housing'), 2)
  assert.equal(count('Not recorded'), 1)
  const only = await createService(rows).query({ analysisId: 'layout-parcels', filters: { sourceHousingSegment: 'Group Housing' } })
  assert.equal(only.counts.spatialFeatureCount, 2)
})

test('the table, the export and the plot details carry the Housing group, Group Housing included', async () => {
  const rows = [
    { gid: '1', plot_no_: 'A1', scheme: 'V', sector: 'S1', status: 'Alloted', counts_as_property: 'true', category: 'E.W.S. 18/40 TYPE HOUSE', housing_segment: 'EWS' },
    { gid: '2', plot_no_: 'A2', scheme: 'V', sector: 'S1', status: 'Alloted', counts_as_property: 'true', category: 'GROUP HOUSING' },
    { gid: '3', plot_no_: 'A3', scheme: 'V', sector: 'S1', status: 'Alloted', counts_as_property: 'true', category: 'COMMERCIAL PLOT' },
  ]
  const result = await createService(rows).query({ analysisId: 'layout-parcels', filters: {} })
  assert.ok(result.analysis.reportColumns.some(({ key }) => key === 'sourceValues.housing_group'))
  const byPlot = Object.fromEntries(result.records.items.map((r) => [r.plotNumber, r.sourceValues.housing_group]))
  assert.deepEqual(byPlot, { A1: 'EWS', A2: 'Group Housing', A3: null })
})

test('field remarks: a plot carries its remark into the filters, the chart, the cards and the table', async () => {
  const base = { scheme: 'V', sector: 'S1', status: 'Alloted', counts_as_property: 'true', category: 'COMMERCIAL PLOT' }
  const rows = [
    { ...base, gid: '1', plot_no_: 'A1', field_remark_code: 'dispute', field_remark_label: 'Dispute reported', field_remark_raw: 'Disputed Plots as per superviser', field_remark_points: '1', dispute_reported: 'true', layout_mismatch_reported: 'false' },
    { ...base, gid: '2', plot_no_: 'A2', field_remark_code: 'layout_dispute', field_remark_label: 'Layout mismatch and dispute reported', field_remark_raw: 'x', field_remark_points: '2', dispute_reported: 'true', layout_mismatch_reported: 'true' },
    { ...base, gid: '3', plot_no_: 'A3', field_remark_code: 'not_found', field_remark_label: 'Plot not found on ground', field_remark_raw: 'y', field_remark_points: '1', dispute_reported: 'false', layout_mismatch_reported: 'false' },
    { ...base, gid: '4', plot_no_: 'A4' },
    { ...base, gid: '5', plot_no_: 'P1', counts_as_property: 'false', nature: 'park', field_remark_code: 'other', field_remark_label: 'Other field note', field_remark_raw: 'Park on ground', field_remark_points: '1', dispute_reported: 'false', layout_mismatch_reported: 'false' },
  ]
  const service = createService(rows)
  const all = await service.query({ analysisId: 'layout-parcels', filters: {} })
  assert.equal(all.kpis.fieldRemarkPlotCount, 4)                // by plot, public land included
  assert.equal(all.kpis.fieldRemarkDisputePlotCount, 2)
  const chart = all.charts.find(({ id }) => id === 'fieldRemark')
  assert.equal(chart.groups.reduce((t, g) => t + g.count, 0), 4)   // only plots that have a remark
  assert.equal(all.counts.spatialFeatureCount, 5)
  const options = await service.getFilterOptions({ analysisId: 'layout-parcels', filters: {} })
  const opt = (key, value) => options.sourceValues[key].find((o) => o.value === value)?.count
  assert.equal(opt('fieldRemark', 'No field remark'), 1)
  assert.equal(opt('disputeReported', 'Yes'), 2)
  assert.equal(opt('layoutMismatchReported', 'Yes'), 1)
  const disputed = await service.query({ analysisId: 'layout-parcels', filters: { disputeReported: 'Yes' } })
  assert.equal(disputed.counts.spatialFeatureCount, 2)
  const cell = Object.fromEntries(all.records.items.map((r) => [r.plotNumber, r.sourceValues.field_remark]))
  assert.deepEqual(cell, { A1: 'Dispute reported', A2: 'Layout mismatch and dispute reported', A3: 'Plot not found on ground', A4: null, P1: 'Other field note' })
  assert.ok(all.analysis.reportColumns.some(({ key }) => key === 'sourceValues.field_remark'))
})

test('field-inspected plots by allotment status: a chart and a "has a field remark" filter that agree', async () => {
  const base = { scheme: 'V', sector: 'S1', counts_as_property: 'true', category: 'COMMERCIAL PLOT' }
  const remark = { field_remark_code: 'dispute', field_remark_label: 'Dispute reported', field_remark_raw: 'x', field_remark_points: '1', dispute_reported: 'true', layout_mismatch_reported: 'false' }
  const rows = [
    { ...base, gid: '1', plot_no_: 'A1', status: 'Alloted', ...remark }, { ...base, gid: '2', plot_no_: 'A2', status: 'Alloted', ...remark },
    { ...base, gid: '3', plot_no_: 'A3', status: null, ...remark }, { ...base, gid: '4', plot_no_: 'A4', status: 'Alloted' }, { ...base, gid: '5', plot_no_: 'A5', status: 'Vacant' },
  ]
  const service = createService(rows)
  const result = await service.query({ analysisId: 'layout-parcels', filters: {} })
  const chart = result.charts.find(({ id }) => id === 'fieldRemarkStatus')
  assert.equal(chart.groups.reduce((t, g) => t + g.count, 0), 3)
  const allotted = chart.groups.find(({ label }) => label === 'Alloted')
  assert.deepEqual(allotted.selection, { sourceStatus: 'Alloted', hasFieldRemark: 'Yes' })
  const clicked = await service.query({ analysisId: 'layout-parcels', filters: allotted.selection })
  assert.equal(clicked.counts.spatialFeatureCount, allotted.count)   // the click shows exactly the plots the slice counts
})
