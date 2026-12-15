import assert from 'node:assert/strict'
import test from 'node:test'
import { aggregateByUse, classifyPlotUse } from '../src/utils/plotUse.js'

const use = (input) => { const { group, sub } = classifyPlotUse(input); return `${group} > ${sub}` }

test('clubs the many spellings of commercial into one heading', () => {
  for (const category of ['COMMERCIAL PLOT', 'Commercial', 'Commercial Plots', 'COMMERCIAL']) {
    assert.equal(use({ category }), 'Commercial > Commercial plots (general)')
  }
})

test('gives commercial its sub-headings', () => {
  assert.equal(use({ category: 'HOTEL PLOTS' }), 'Commercial > Hotel and resort')
  assert.equal(use({ category: 'DORMITORY BUDGET HOTEL' }), 'Commercial > Hotel and resort')
  assert.equal(use({ category: 'IT PLOTS' }), 'Commercial > IT plots')
  assert.equal(use({ category: 'L.S.C' }), 'Commercial > Shops, local shopping centres (LSC / CSC)')
  assert.equal(use({ category: 'CSC' }), 'Commercial > Shops, local shopping centres (LSC / CSC)')
  assert.equal(use({ category: 'LOCAL SHOPPING CUM S.P.O' }), 'Commercial > Shops, local shopping centres (LSC / CSC)')
  assert.equal(use({ category: 'MULTIPLEX MALL/COMMERCIAL' }), 'Commercial > Multiplex and mall')
  assert.equal(use({ category: 'VEGETABLE PLOTS' }), 'Commercial > Vegetable market plots')
  assert.equal(use({ category: 'PETROL PUMP' }), 'Commercial > Petrol pump')
})

test('a school plot or a hotel plot is not a residential plot just because it says plot', () => {
  assert.equal(use({ category: 'HIGH SCHOOL PLOT' }), 'Institutional > School and education')
  assert.equal(use({ category: 'NURSING HOME PLOT' }), 'Institutional > Nursing home and health')
  assert.equal(use({ category: 'HOTEL PLOT' }), 'Commercial > Hotel and resort')
})

test('residential: housing group first, then the kind of plot or house', () => {
  assert.equal(use({ category: 'E.W.S. 18/40 TYPE HOUSE', segment: 'EWS' }), 'Residential > EWS')
  assert.equal(use({ category: 'HIG (HIG)', segment: 'HIG' }), 'Residential > HIG')
  assert.equal(use({ category: '122/200 (SFS (PREMIUM))' }), 'Residential > Semi-finished and premium houses')
  assert.equal(use({ category: 'PLOTS OF 162 SQM' }), 'Residential > Residential plots')
  assert.equal(use({ category: '31/63 TYPE HOUSE' }), 'Residential > Houses (group not stated)')
  assert.equal(use({ category: '1BHK (1BHK)' }), 'Residential > Houses (group not stated)')
})

test('group housing, mixed use and utilities keep their own place', () => {
  assert.equal(use({ category: 'GROUP HOUSING' }), 'Group housing > Group housing plots')
  assert.equal(use({ category: 'MIXED LANDUSE' }), 'Mixed use > Mixed land use')
  assert.equal(use({ category: 'GARBAGE HOUSE' }), 'Use not stated > Utility, structure or other')
  assert.equal(use({ category: 'OVER HEAD TANK' }), 'Use not stated > Utility, structure or other')
})

test('without a readable category the land use, then the plain type, decides', () => {
  assert.equal(use({ landuse: 'OTHER COMMERCIAL (COMMERCIAL)' }), 'Commercial > Commercial plots (general)')
  assert.equal(use({ inferred: 'Residential' }), 'Residential > Houses (group not stated)')
  assert.equal(use({ propertyType: 'Non Residential' }), 'Use not stated > Non-residential, use not stated')
  assert.equal(use({ propertyType: 'Vacant' }), 'Use not stated > Not recorded')
  assert.equal(use({}), 'Use not stated > Not recorded')
})

test('adds rows that share every value, keeps plot counts and areas, and gives public land no use', () => {
  const base = { scheme: 'A', sector: 'S1', property_t: 'Non Residential', status: 'Alloted', counts_as_property: true, nature: null, property_type_inferred: null, main_road_width_m: 12 }
  const rows = aggregateByUse([
    { ...base, category: 'COMMERCIAL PLOT', landuse: null, housing_segment: null, plot_count: 3, area_ha: 1.5 },
    { ...base, category: 'Commercial', landuse: null, housing_segment: null, plot_count: 2, area_ha: 0.5 },
    { ...base, category: 'HOTEL PLOT', landuse: null, housing_segment: null, plot_count: 1, area_ha: 1 },
    { ...base, counts_as_property: false, nature: 'park', category: null, landuse: null, housing_segment: null, plot_count: 4, area_ha: 9 },
  ])
  assert.equal(rows.length, 3)
  assert.deepEqual(rows.find((row) => row.sub_use === 'Commercial plots (general)'),
    { ...base, use_group: 'Commercial', sub_use: 'Commercial plots (general)', plot_count: 5, area_ha: 2 })
  assert.equal(rows.find((row) => row.nature === 'park').use_group, null)
  assert.equal(rows.reduce((total, row) => total + row.plot_count, 0), 10)
})
