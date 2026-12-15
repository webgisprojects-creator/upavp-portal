import { describe, expect, it } from 'vitest'
import { buildLayoutChartClasses, buildPublicLand } from './layoutChart.js'
const rows = [
  { scheme: 'A', sector: 'Sector-5', property_t: 'Residential', status: 'Alloted', area_ha: 1, plot_count: 10 },
  { scheme: 'A', sector: 'Sector-6', property_t: 'Commercial', status: 'Vacant', area_ha: 2, plot_count: 20 },
  { scheme: 'B', sector: 'Sector-5', property_t: 'Residential', status: 'Other', area_ha: 3, plot_count: 30 },
  { scheme: null, sector: null, property_t: null, status: null, area_ha: 4, plot_count: 40 },
]
describe('layout chart totals', () => {
  it('lists schemes in ascending order, missing names last', () => {
    expect(buildLayoutChartClasses(rows, 'scheme').map(({ name, area }) => [name, area]))
      .toEqual([['A', 3], ['B', 3], ['Unspecified', 4]])
  })
  it('retains property type totals without geometry', () => {
    expect(buildLayoutChartClasses(rows, 'property_t').map(({ name, area }) => [name, area]))
      .toEqual([['Residential', 4], ['Null', 4], ['Commercial', 2]])
  })
  it('combines property type values that differ only by case or surrounding spaces', () => {
    expect(buildLayoutChartClasses([
      { property_t: 'Vacant', area_ha: 0.01, plot_count: 1 },
      { property_t: ' vacant ', area_ha: 0.02, plot_count: 2 },
      { property_t: 'VACANT', area_ha: 0.03, plot_count: 3 },
    ], 'property_t')).toEqual([{ name: 'Null', area: 0.06, count: 6, subclasses: [] }]) // "Vacant" is a status typed in the type column: not recorded
  })
  it('matches checked schemes and exact sector values', () => {
    expect(buildLayoutChartClasses(rows, 'property_t', {
      schemeValues: ['A'], sectorValues: ['Sector-6'], includeUnspecified: false,
    })).toEqual([{ name: 'Commercial', area: 2, count: 20, subclasses: [] }])
  })
  it('handles unchecked schemes and unspecified selection', () => {
    expect(buildLayoutChartClasses(rows, 'scheme', { schemeValues: [], includeUnspecified: false })).toEqual([])
    expect(buildLayoutChartClasses(rows, 'scheme', { schemeValues: [], includeUnspecified: true }))
      .toEqual([{ name: 'Unspecified', area: 4, count: 40, subclasses: [] }])
  })
  it('tells a status that is neither Alloted nor Vacant from a plot with no status, as the map does, in a fixed order', () => {
    expect(buildLayoutChartClasses(rows, 'status').map(({ name, area }) => [name, area]))
      .toEqual([['Alloted', 1], ['Vacant', 2], ['Status not recorded', 4], ['Other status', 3]])
  })
  it('counts the plots next to the area, with the same filters', () => {
    expect(buildLayoutChartClasses(rows, 'status').map(({ name, area, count }) => [name, area, count]))
      .toEqual([['Alloted', 1, 10], ['Vacant', 2, 20], ['Status not recorded', 4, 40], ['Other status', 3, 30]])
    expect(buildLayoutChartClasses(rows, 'status', { schemeValues: ['A'], includeUnspecified: false })
      .map(({ name, count }) => [name, count])).toEqual([['Alloted', 10], ['Vacant', 20]])
  })
  it('shows public land as its own last class in the status chart, split by kind, and keeps it out of the other statuses', () => {
    const withPublic = [
      ...rows,
      { scheme: 'A', status: 'Other', area_ha: 5, plot_count: 7, counts_as_property: false, nature: 'park' },
      { scheme: 'A', status: 'Other', area_ha: 1, plot_count: 2, counts_as_property: false, nature: 'park' },
    ]
    expect(buildLayoutChartClasses(withPublic, 'status').find(({ name }) => name === 'Status not recorded'))
      .toMatchObject({ area: 4, count: 40 })
    expect(buildPublicLand(withPublic)).toEqual([{ name: 'Parks', area: 6, count: 9 }])
    const classes = buildLayoutChartClasses(withPublic, 'status')
    expect(classes.at(-1)).toMatchObject({ name: 'Public land', area: 6, count: 9, uses: [{ name: 'Parks', area: 6, count: 9, subs: [{ name: 'Parks', area: 6, count: 9 }] }] })
    // the type chart still leaves public land out
    expect(buildLayoutChartClasses(withPublic, 'property_t').some(({ name }) => name === 'Public land')).toBe(false)
  })
  it('splits each status by the plot\'s property_t: Residential, Non-residential, Type not recorded, and keeps the totals', () => {
    const base = { sector: 'Sector-5', area_ha: 1 }
    const rows = [
      { ...base, status: 'Vacant', property_t: 'Non Residential', area_ha: 2, plot_count: 1 },
      { ...base, status: 'Vacant', property_t: 'Non Residential', use_group: 'Commercial', area_ha: 1, plot_count: 7 },
      { ...base, status: 'Vacant', property_t: 'Residential', area_ha: 0.5, plot_count: 2 },
      { ...base, status: 'Vacant', property_t: 'Vacant', area_ha: 4, plot_count: 3 }, // "Vacant" is not a type
      { ...base, status: 'Vacant', property_t: 'Others', area_ha: 0.2, plot_count: 1 },
      { ...base, status: 'Vacant', property_t: null, area_ha: 1.5, plot_count: 2 },
      { ...base, status: 'Vacant', property_t: '', area_ha: 0.3, plot_count: 1 },
    ]
    const [vacant] = buildLayoutChartClasses(rows, 'status')
    expect(vacant).toMatchObject({ name: 'Vacant', count: 17, area: 9.5 })
    // fixed order; the text of the plot (use_group) plays no part
    expect(vacant.uses.map(({ name, count, area }) => [name, count, Number(area.toFixed(2))])).toEqual([
      ['Residential', 2, 0.5], ['Non-residential', 8, 3], ['Type not recorded', 7, 6],
    ])
    // the rows add up to the status
    expect(vacant.uses.reduce((total, { count }) => total + count, 0)).toBe(vacant.count)
    // each row is a single line: its one sub-row is itself
    expect(vacant.uses.every(({ name, subs }) => subs.length === 1 && subs[0].name === name)).toBe(true)
    // the same use under another status stays separate; the property type chart has no uses
    expect(buildLayoutChartClasses(rows, 'property_t')[0].uses).toBeUndefined()
  })
  it('rejects an invalid plot count', () => {
    expect(() => buildLayoutChartClasses([{ area_ha: 1, plot_count: 'x' }], 'scheme')).toThrow(/invalid chart plot count/)
  })
  it('rejects invalid areas', () => {
    expect(() => buildLayoutChartClasses([{ area_ha: 'invalid' }], 'scheme')).toThrow(/invalid chart area/)
  })
})

describe('property type chart: wrong types and the kinds of public land', () => {
  const base = { scheme: 'A', sector: 'S1', status: 'Alloted', counts_as_property: true, nature: null, property_type_inferred: null, plot_count: 1, area_ha: 1 }
  it('counts only what PEMS recorded: an empty type, a status word ("Vacant") or a number ("5425") is Not recorded, nothing is read from the category', async () => {
    const { buildLayoutChartClasses } = await import('./layoutChart.js')
    const out = buildLayoutChartClasses([
      { ...base, property_t: 'Residential' },
      { ...base, property_t: 'Vacant', plot_count: 18 },
      { ...base, property_t: '5425' },
      { ...base, property_t: null, property_type_inferred: 'Residential', plot_count: 4 },   // the database could read it from the category: this chart does not
      { ...base, property_t: 'Others' },
    ], 'property_t')
    const count = (name) => out.find((c) => c.name === name)?.count
    expect(count('Residential')).toBe(1)
    expect(count('Null')).toBe(23)                 // 18 + 1 + 4: the gaps stay visible
    expect(count('Vacant')).toBeUndefined()
    expect(count('Others')).toBe(1)
    expect(out.every((c) => !('fromCategoryCount' in c))).toBe(true)
    expect(out.reduce((t, c) => t + c.count, 0)).toBe(25)
  })
  it('lists institutional public land by its kind, and the total stays the same', async () => {
    const { buildPublicLand } = await import('./layoutChart.js')
    const rows = [
      { counts_as_property: false, nature: 'institutional', public_kind: 'Schools and colleges', plot_count: 50, area_ha: 19.4 },
      { counts_as_property: false, nature: 'institutional', public_kind: 'Health (nursing homes, health centres)', plot_count: 22, area_ha: 7.4 },
      { counts_as_property: false, nature: 'park', plot_count: 353, area_ha: 102.1 },
    ]
    const land = buildPublicLand(rows)
    expect(land.map((l) => l.name)).toEqual(['Parks', 'Schools and colleges', 'Health (nursing homes, health centres)'])
    expect(land.reduce((t, l) => t + l.count, 0)).toBe(425)
  })
})
