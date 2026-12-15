import assert from 'node:assert/strict'
import test from 'node:test'
import { aggregateByUse, classifyPlotUse, derivePlotCategory, institutionalKind, plotFinish } from '../src/utils/plotUse.js'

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
    { ...base, use_group: 'Commercial', sub_use: 'Commercial plots (general)', public_kind: null, plot_count: 5, area_ha: 2 })
  assert.equal(rows.find((row) => row.nature === 'park').use_group, null)
  assert.equal(rows.reduce((total, row) => total + row.plot_count, 0), 10)
})

test('spaced initials are read: "S. F. S.  80 /122 TYPE HOUSE" is a semi-finished house', () => {
  assert.equal(use({ category: 'S. F. S.  80 /122 TYPE HOUSE' }), 'Residential > Semi-finished and premium houses')
  assert.equal(plotFinish('S. F. S.  80 /122 TYPE HOUSE'), 'Semi-finished')
  assert.equal(plotFinish('PREMIUM HOUSE'), 'Premium')
  assert.equal(plotFinish('PLOT'), null)
})

test('TRANSFARMER (typo) is a utility', () => {
  assert.equal(use({ category: 'TRANSFARMER' }), 'Use not stated > Utility, structure or other')
})

test('a bare BLOCK is not a house, and 11/12/1 plotted development is not a house', () => {
  assert.equal(use({ category: 'BLOCK' }), 'Use not stated > Not recorded')
  assert.equal(use({ category: '11/12/1 PLOTTED DEVLOPMENT' }), 'Residential > Residential plots')
  assert.equal(use({ category: '11/12/1' }), 'Use not stated > Not recorded')
  assert.equal(use({ category: '31/63' }), 'Residential > Houses (group not stated)')
})

test('UT / UTI is only a weak sign: land use rules come first, a real use in the text wins', () => {
  assert.equal(use({ category: 'UT' }), 'Use not stated > Utility, structure or other')
  assert.equal(use({ category: 'UTI', landuse: 'OTHER COMMERCIAL (COMMERCIAL)' }), 'Commercial > Commercial plots (general)')
  assert.equal(use({ category: 'UTI HOTEL' }), 'Commercial > Hotel and resort')
  assert.equal(use({ category: 'UT', landuse: 'something unreadable' }), 'Use not stated > Utility, structure or other')
})

test('park and green words are a park, not a house', () => {
  assert.equal(use({ category: 'PARK' }), 'Use not stated > Park or green area')
  assert.equal(use({ category: 'GREEN BELT' }), 'Use not stated > Park or green area')
  assert.equal(use({ category: 'HOTEL NEAR PARK' }), 'Commercial > Hotel and resort')
})

test('landusenam gives the housing group when the category text has none, text first', () => {
  assert.equal(use({ category: '31/63 TYPE HOUSE', landuse: 'MIG HOUSE' }), 'Residential > MIG')
  assert.equal(use({ category: 'E.W.S. 18/40 TYPE HOUSE', landuse: 'MIG HOUSE' }), 'Residential > EWS')
  assert.equal(use({ landuse: 'LIG HOUSE' }), 'Residential > LIG')
  assert.equal(use({ category: 'PLOT', landuse: 'HIG HOUSE' }), 'Residential > HIG')
})

test('category group / type / finish for a plot', () => {
  const d = (row) => derivePlotCategory({ counts_as_property: 'true', ...row })
  assert.deepEqual(d({ category: '122/200 (SFS (PREMIUM))' }), { category_group: 'Residential', category_type: 'House - group not stated', finish: 'Semi-finished' })
  assert.deepEqual(d({ category: 'PLOTS OF 162 SQM' }), { category_group: 'Residential', category_type: 'Plot (no house)', finish: null })
  assert.deepEqual(d({ category: 'X', landusenam: 'EWS HOUSE' }), { category_group: 'Residential', category_type: 'EWS', finish: null })
  assert.deepEqual(d({ category: 'HOTEL PLOT' }), { category_group: 'Commercial', category_type: 'Hotel and resort', finish: null })
  assert.deepEqual(d({ category: 'TRANSFARMER' }), { category_group: 'Utilities', category_type: 'Utility, structure or other', finish: null })
  assert.deepEqual(d({}), { category_group: 'Use not stated', category_type: 'Not recorded', finish: null })
})

test('public land is its own group, told apart by nature, then by words', () => {
  const d = (row) => derivePlotCategory({ counts_as_property: 'false', ...row })
  assert.deepEqual(d({ nature: 'park' }), { category_group: 'Public land', category_type: 'Parks', finish: null })
  assert.equal(d({ nature: 'road' }).category_type, 'Roads')
  assert.equal(d({ nature: 'institutional' }).category_type, 'Schools and institutions')
  assert.equal(d({ category: 'PARK' }).category_type, 'Parks')
  assert.equal(d({}).category_type, 'Other public land')
})

test('institutional public land is told apart by its category text', () => {
  const kind = (category, landuse) => institutionalKind({ category, landuse })
  assert.equal(kind('SCHOOL'), 'Schools and colleges')
  assert.equal(kind('NURSARY SCHOOL'), 'Schools and colleges')
  assert.equal(kind('NURSING HOME'), 'Health (nursing homes, health centres)')   // a nursing home is not a nursery
  assert.equal(kind('HEALTH CENTRE /NURSING HOMES'), 'Health (nursing homes, health centres)')
  assert.equal(kind('SEEMA SURAKSHA BAL/POLICE LINE'), 'Police, fire and offices')
  assert.equal(kind('POLICE FIRE STATION'), 'Police, fire and offices')
  assert.equal(kind('COMMUNITY CENTRE'), 'Community centres and convention')
  assert.equal(kind('CONVENTION CENTER'), 'Community centres and convention')
  assert.equal(kind('INSTITUTIONAL'), 'Institutional (kind not stated)')
  assert.equal(kind(null, 'NURSING INSTITUTE (HEALTH FACILITY)'), 'Health (nursing homes, health centres)')
})
test('the chart rows keep the kinds of institutional land apart and add up', () => {
  const rows = [
    { counts_as_property: false, nature: 'institutional', category: 'SCHOOL', plot_count: 2, area_ha: 1 },
    { counts_as_property: false, nature: 'institutional', category: 'NURSING HOME', plot_count: 3, area_ha: 2 },
    { counts_as_property: false, nature: 'park', category: null, plot_count: 5, area_ha: 4 },
  ]
  const out = aggregateByUse(rows)
  assert.equal(out.length, 3)
  assert.equal(out.reduce((t, r) => t + r.plot_count, 0), 10)
  assert.deepEqual(out.map((r) => r.public_kind), ['Schools and colleges', 'Health (nursing homes, health centres)', null])
})
