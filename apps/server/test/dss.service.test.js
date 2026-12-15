import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDssService, SOURCE_VALUE_BLANK } from '../src/services/dss.service.js'

const sourceRows = [
  {
    gid: 1,
    plot_no_: 'GH-1',
    scheme: 'Vrindavan',
    sector: 'Sector 1',
    category: 'GROUP HOUSING',
    category_1: 'Group Housing',
    property_t: 'Non Residential',
    propertyt: 'Residential',
    propertyco: '2500000',
    paidamount: '1500000',
    area: '127.00',
    area_sq_m: '0.00',
    status: 'Alloted',
    gis_area_sq_m: 3000,
    source_area_sq_m: 0,
  },
  {
    gid: 2,
    plot_no_: 'GH-2',
    scheme: 'Vrindavan',
    sector: 'Sector 1',
    category: 'GROUP HOUSING',
    category_1: 'Group Housing Plot',
    property_t: null,
    propertyt: null,
    propertyco: null,
    paidamount: null,
    area: '5000.00',
    area_sq_m: '5000.00',
    status: 'Vacant',
    gis_area_sq_m: 5000,
    source_area_sq_m: 5000,
  },
  {
    gid: 3,
    plot_no_: '10',
    scheme: 'Vrindavan',
    sector: 'Sector 2',
    category: 'PLOT',
    category_1: 'PLOT (PLT)',
    property_t: 'Residential',
    propertyt: 'Residential',
    propertyco: '3500000',
    paidamount: '3500000',
    area: '120.00',
    area_sq_m: '0.00',
    status: null,
    gis_area_sq_m: 120,
    source_area_sq_m: 0,
  },
]

function createService() {
  const calls = []
  const service = createDssService({
    async getDssLayoutRecords() {
      return sourceRows
    },
    async getDssSelectionExtent(ids) {
      calls.push({ type: 'extent', ids })
      return ids.length ? [80, 26, 81, 27] : null
    },
    async getDssMapFeatures(ids, bbox, simplifyToleranceMeters) {
      calls.push({ type: 'features', ids, bbox, simplifyToleranceMeters })
      return ids.map((gid) => ({
        gid,
        geometry: { type: 'Point', coordinates: [80.5, 26.5] },
      }))
    },
  })
  return { service, calls }
}

test('Group Housing query returns layout counts and only stored positive area values', async () => {
  const { service } = createService()
  const result = await service.query({
    analysisId: 'group-housing-allotment',
    filters: { scheme: 'Vrindavan' },
    page: 1,
    pageSize: 10,
  })

  assert.equal(result.counts.spatialFeatureCount, 2)
  assert.equal(result.counts.sourceRecordCount, 2)
  assert.equal(result.counts.registeredPropertyRecordCount, null)
  assert.equal(result.kpis.allottedParcelCount, 1)
  assert.equal(result.kpis.vacantParcelCount, 1)
  assert.equal(result.kpis.unknownStatusParcelCount, 0)
  assert.equal(result.kpis.sourceAreaRecordCount, 1)
  assert.equal(result.kpis.totalSourceAreaSqM, 5000)
  assert.equal(result.kpis.totalArea, 5127)
  assert.ok(result.map.legend.items.some(({ label, count }) => label === 'Allotted' && count === 1))
  assert.equal(result.records.items.some((record) => 'gisAreaSqM' in record), false)
  assert.deepEqual(result.map.extent, [80, 26, 81, 27])
  assert.equal(result.records.items[0].recordLevel, 'parcel')
  assert.equal(result.records.items[0].registeredPropertyCategory, null)
})

test('default DSS results show every selected plot in a land use chart', async () => {
  const { service } = createService()
  const result = await service.query({
    analysisId: 'layout-parcels',
    filters: {},
    page: 1,
    pageSize: 10,
  })

  const landUse = result.charts.find(({ id }) => id === 'mainCategory')
  assert.equal(landUse.title, 'Land use (As per Layout)')
  assert.equal(landUse.groups.reduce((sum, { count }) => sum + count, 0), result.counts.spatialFeatureCount)
})

test('chart-compatible status filters update the same map selection and report', async () => {
  const { service, calls } = createService()
  const result = await service.query({
    analysisId: 'group-housing-allotment',
    filters: { administrativeStatus: 'vacant' },
    page: 1,
    pageSize: 10,
  })
  const map = await service.getMapFeatures({
    analysisId: 'group-housing-allotment',
    filters: { administrativeStatus: 'vacant' },
    bbox: [80, 26, 81, 27],
    simplifyToleranceMeters: 1.5,
  })

  assert.equal(result.counts.spatialFeatureCount, 1)
  assert.equal(result.records.items[0].administrativeStatus.key, 'vacant')
  assert.deepEqual(map.features.map(({ id }) => id), ['2'])
  assert.deepEqual(map.features[0].properties, { property_t: null, status: 'Vacant', paymentStatus: map.features[0].properties.paymentStatus, landUse: map.features[0].properties.landUse, nature: null })
  assert.ok(map.features[0].properties.paymentStatus)
  assert.ok(map.features[0].properties.landUse)
  assert.deepEqual(calls.find(({ type }) => type === 'features').ids, [2])
  assert.equal(calls.find(({ type }) => type === 'features').simplifyToleranceMeters, 1.5)
})

test('map feature details are fetched for a selected record without changing popup attributes', async () => {
  const { service } = createService()
  const result = await service.getFeatureDetails({
    analysisId: 'layout-parcels',
    filters: { scheme: 'Vrindavan' },
    gid: '1',
  })

  assert.equal(result.properties.gisParcelId, '1')
  assert.equal(result.properties.property_t, 'Non Residential')
  assert.equal(result.properties.status, 'Alloted')
  assert.equal(result.properties.propertyco, '2500000')
  assert.equal(result.properties.mainCategory, 'Group Housing')
})

test('selected map feature details include geometry only when requested', async () => {
  const { service, calls } = createService()
  const result = await service.getFeatureDetails({
    analysisId: 'layout-parcels',
    filters: { scheme: 'Vrindavan' },
    gid: '1',
    includeGeometry: true,
  })

  assert.deepEqual(result.geometry, { type: 'Point', coordinates: [80.5, 26.5] })
  assert.deepEqual(calls.find(({ type }) => type === 'features').ids, [1])
})

test('map feature details reject records outside the active selection', async () => {
  const { service } = createService()
  await assert.rejects(
    service.getFeatureDetails({
      analysisId: 'layout-parcels',
      filters: { scheme: 'Not a scheme' },
      gid: '1',
    }),
    /not in the current selection/,
  )
})

test('prepared layout classifications are reused while the repository returns the same rows', async () => {
  let classificationReads = 0
  const rows = sourceRows.map((row) => ({
    ...row,
    get uniqueprop() {
      classificationReads += 1
      return row.uniqueprop
    },
  }))
  const service = createDssService({
    async getDssLayoutRecords() {
      return rows
    },
    async getDssSelectionExtent() {
      return null
    },
    async getDssMapFeatures() {
      return []
    },
  })

  await service.exportRecords({ analysisId: 'layout-parcels' })
  const firstPreparationReads = classificationReads
  await service.exportRecords({ analysisId: 'layout-parcels' })

  assert.ok(firstPreparationReads > 0)
  assert.equal(classificationReads, firstPreparationReads)
})

test('map simplification tolerance is validated', async () => {
  const { service, calls } = createService()
  await assert.rejects(
    service.getMapFeatures({
      analysisId: 'layout-parcels',
      bbox: [80, 26, 81, 27],
      simplifyToleranceMeters: 11,
    }),
    /simplifyToleranceMeters/,
  )
  assert.equal(calls.some(({ type }) => type === 'features'), false)
})

test('source-column filters use exact table values and include their matching counts', async () => {
  const { service } = createService()
  const result = await service.query({
    analysisId: 'group-housing-allotment',
    filters: {
      sourceCategory: 'GROUP HOUSING',
      sourceStatus: 'Vacant',
      sourceAreaSqM: 5000,
    },
  })

  assert.equal(result.counts.sourceRecordCount, 1)
  assert.equal(result.records.items[0].plotNumber, 'GH-2')
  assert.deepEqual(result.filterOptions.sourceValues.sourceStatus, [
    { value: 'Vacant', label: 'Vacant', count: 1 },
  ])
})

test('property cost filter uses exact propertyco values and reports database counts', async () => {
  const { service } = createService()
  const result = await service.query({
    analysisId: 'layout-parcels',
    filters: { sourcePropertyCo: '2500000' },
  })

  assert.equal(result.counts.sourceRecordCount, 1)
  assert.equal(result.records.items[0].plotNumber, 'GH-1')
  assert.ok(result.filterOptions.sourceValues.sourcePropertyCo.some(
    ({ value, count }) => value === '2500000' && count === 1,
  ))
  assert.equal(result.analysis.availableFilters.includes('sourcePropertyt'), false)
  assert.equal(result.analysis.availableFilters.includes('sourcePropertyCo'), true)
  assert.equal(result.analysis.availableFilters.includes('sourceStatus'), false)
})

test('every filter narrows every other filter: options count with all the other choices applied', async () => {
  const { service } = createService()
  const options = await service.getFilterOptions({
    analysisId: 'layout-parcels',
    filters: {
      sourcePropertyT: 'Residential',
      scheme: 'Vrindavan',
    },
  })

  assert.deepEqual(options.schemes, [
    { value: 'Vrindavan', label: 'Vrindavan', count: 1 }, // only the Residential plots count, whichever scheme is chosen
  ])
  assert.deepEqual(options.sectors, [
    { value: 'Sector 2', label: 'Sector 2', count: 1 }, // the only Residential plot is in Sector 2
  ])
  assert.deepEqual(options.administrativeStatuses, [
    { key: 'unknown', label: 'Status not recorded', count: 1 },
  ])
  assert.deepEqual(options.sourceValues.sourcePropertyCo, [
    { value: '3500000', label: '3500000', count: 1 },
  ])
  assert.deepEqual(options.paymentStatuses, [
    { value: 'fully-paid', count: 1 },
  ])
})

test('table export returns every record matching the active table filters', async () => {
  const { service } = createService()
  const result = await service.exportRecords({
    analysisId: 'layout-parcels',
    filters: { scheme: 'Vrindavan', sector: 'Sector 1' },
  })

  assert.equal(result.totalRecords, 2)
  assert.deepEqual(result.items.map(({ plotNumber }) => plotNumber), ['GH-1', 'GH-2'])
  assert.ok(result.items.every(({ scheme, sector }) => scheme === 'Vrindavan' && sector === 'Sector 1'))
  assert.ok(result.analysis.reportColumns.some(({ key }) => key === 'remainingAmount'))
  assert.ok(result.analysis.reportColumns.some(({ key }) => key === 'remainingPercentage'))
})

test('payment status filters and report values use propertyco and paidamount', async () => {
  const { service } = createService()
  const result = await service.query({
    analysisId: 'layout-parcels',
    filters: { paymentStatus: 'above-50-up-to-75' },
  })

  assert.equal(result.counts.sourceRecordCount, 1)
  assert.deepEqual(
    {
      propertyCost: result.records.items[0].propertyCost,
      paidAmount: result.records.items[0].paidAmount,
      paidPercentage: result.records.items[0].paidPercentage,
      remainingAmount: result.records.items[0].remainingAmount,
      remainingPercentage: result.records.items[0].remainingPercentage,
      pendingAmount: result.records.items[0].pendingAmount,
    },
    {
      propertyCost: 2500000,
      paidAmount: 1500000,
      paidPercentage: 60,
      remainingAmount: 1000000,
      remainingPercentage: 40,
      pendingAmount: 1000000,
    },
  )
  assert.equal(result.records.items[0].sourceValues.propertyco, '2500000')
  assert.equal(result.records.items[0].sourceValues.paidamount, '1500000')
  assert.equal(result.records.items[0].sourceValues.area, '127.00')
  assert.equal(result.records.items[0].sourceValues.area_sq_m, '0.00')
  assert.ok(result.analysis.reportColumns.some(({ key, label }) => key === 'sourceValues.propertyco' && label === 'propertyco'))
  assert.ok(result.analysis.reportColumns.some(({ key, label }) => key === 'sourceValues.paidamount' && label === 'paidamount'))

  const customRange = await service.query({
    analysisId: 'layout-parcels',
    filters: {
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingAmount',
      paymentRangeMin: 1000000,
      paymentRangeMax: 1000000,
    },
  })
  assert.deepEqual(customRange.records.items.map(({ plotNumber }) => plotNumber), ['GH-1'])

  const remainingPercentageRange = await service.query({
    analysisId: 'layout-parcels',
    filters: {
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingPercentage',
      paymentRangeMin: 40,
      paymentRangeMax: 40,
    },
  })
  assert.deepEqual(remainingPercentageRange.records.items.map(({ plotNumber }) => plotNumber), ['GH-1'])
})

test('blank source values can be selected without treating them as arbitrary text', async () => {
  const { service } = createService()
  const result = await service.query({
    analysisId: 'layout-parcels',
    filters: { sourceStatus: SOURCE_VALUE_BLANK },
  })

  assert.equal(result.counts.sourceRecordCount, 1)
  assert.equal(result.records.items[0].plotNumber, '10')
})

test('area filters use exact stored source values rather than geometry area', async () => {
  const { service } = createService()
  const result = await service.query({
    analysisId: 'layout-parcels',
    filters: { sourceAreaSqM: 0 },
  })

  assert.equal(result.counts.sourceRecordCount, 2)
  assert.equal(result.kpis.sourceAreaRecordCount, 0)
  assert.equal(result.kpis.totalSourceAreaSqM, 0)
  assert.equal(result.kpis.totalArea, 247)
})

test('map-feature requests require a viewport bbox', async () => {
  const { service } = createService()
  await assert.rejects(
    service.getMapFeatures({ analysisId: 'group-housing-allotment' }),
    /bbox is required/i,
  )
})

test('road width analyses keep only properties on roads wide enough, and leave out public land', async () => {
  const row = (gid, props) => ({ gid, plot_no_: `P-${gid}`, scheme: 'Vrindavan', sector: 'Sector 1', category: 'Commercial Plot', property_t: 'Non Residential',
    status: 'Alloted', counts_as_property: 'true', main_road_width_m: '18', plot_area_m2: '600', ...props })
  const rows = [
    row(1, {}),                                   // commercial, 18 m road: counts
    row(2, { main_road_width_m: '9' }),           // commercial on a 9 m road: no
    row(3, { main_road_width_m: '' }),            // no road width known: never matches
    row(4, { counts_as_property: 'false' }),      // public land: no
  ]
  const service = createDssService({ async getDssLayoutRecords() { return rows }, async getDssSelectionExtent() { return null }, async getDssMapFeatures() { return [] } })
  const commercial = await service.query({ analysisId: 'commercial-wide-roads', filters: {} })
  assert.equal(commercial.counts.sourceRecordCount, 1)
  const large = await service.query({ analysisId: 'large-plots-wide-roads', filters: {} })
  assert.equal(large.counts.sourceRecordCount, 1)
})

test('road width is offered as five groups with their counts, and a group filters the plots', async () => {
  const widths = [3, 4.5, 6, 7.5, 9, 9, 12, 14, 15, 18, 24, 30, null]
  const rows = widths.map((width, index) => ({
    gid: index + 1, plot_no_: `P-${index + 1}`, scheme: 'Vrindavan', sector: 'Sector 1', category: 'EWS HOUSE', property_t: 'Residential',
    status: 'Alloted', counts_as_property: 'true', main_road_width_m: width == null ? '' : String(width), plot_area_m2: '30',
  }))
  const service = createDssService({ async getDssLayoutRecords() { return rows }, async getDssSelectionExtent() { return null }, async getDssMapFeatures() { return [] } })
  const result = await service.query({ analysisId: 'layout-parcels', filters: {} })
  const options = result.filterOptions.sourceValues.sourceRoadWidth
  assert.deepEqual(options.map(({ value, label, count }) => [value, label, count]), [
    ['<9', 'Below 9 m', 4],
    ['9..12', '9 to under 12 m', 2],
    ['12..18', '12 to under 18 m', 3],
    ['18..24', '18 to under 24 m', 1],
    ['>=24', '24 m and above', 2],
    [SOURCE_VALUE_BLANK, 'No road within 6 m', 1],
  ])
  const counts = async (value) => (await service.query({ analysisId: 'layout-parcels', filters: { sourceRoadWidth: value } })).counts.sourceRecordCount
  assert.equal(await counts('<9'), 4)
  assert.equal(await counts('9..12'), 2)   // 12 m is not in 9..12: the upper width is not included
  assert.equal(await counts('12..18'), 3)  // 12 is in, 18 is not
  assert.equal(await counts('18..24'), 1)
  assert.equal(await counts('>=24'), 2)
  assert.equal(await counts(SOURCE_VALUE_BLANK), 1)
})
