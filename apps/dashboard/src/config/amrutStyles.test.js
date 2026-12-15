import { describe, it, expect } from 'vitest'
import { amrutColor, amrutStyle, amrutSymbol, AMRUT_STYLES } from './amrutStyles.js'
import { AMRUT_MASTERPLAN, AMRUT_LANDUSE } from './amrutColors.js'
import { MASTERPLAN_GROUPS } from './masterplanClasses.js'
import { LANDUSE_CLASSES } from './landuseClasses.js'

describe('AMRUT colours', () => {
  it('are on, and switching them off gives the usual colours and styles back', () => {
    expect(AMRUT_STYLES).toBe(true)
    expect(amrutColor('masterplan', 'Residential', '#ffe45c', false)).toBe('#ffe45c')
    expect(amrutStyle('Planning:vr_landuse', false)).toBe('Planning:vr_landuse')
    expect(amrutStyle('Planning:vr_landuse')).toBe('Planning:vr_landuse_amrut')
  })
  it('switch the colour and the style name together when on', () => {
    expect(amrutColor('masterplan', 'Residential', '#ffe45c', true)).toBe(AMRUT_MASTERPLAN.Residential)
    expect(amrutColor('landuse', 'Commercial', '#2f5fc4', true)).toBe(AMRUT_LANDUSE.Commercial)
    expect(AMRUT_LANDUSE.Commercial).not.toBe('#2f5fc4')
    expect(amrutStyle('Planning:masterplan2031_lucknow_v2', true)).toBe('Planning:masterplan2031_lucknow_amrut')
    expect(amrutStyle('Planning:vr_landuse', true)).toBe('Planning:vr_landuse_amrut')
  })
  it('show the standard\'s own symbol picture in the legend, only for types that have one', () => {
    expect(typeof amrutSymbol('Hospital', true)).toBe('string')
    expect(amrutSymbol('Hospital', false)).toBeNull()
    expect(amrutSymbol('Undefined area', true)).toBeNull()
  })
  it('keep the usual colour where the standard has no symbol', () => {
    for (const value of ['Undefined area', 'NIL', 'Road Buffer', 'Prohibited area']) expect(amrutColor('masterplan', value, '#123456', true)).toBe('#123456')
    for (const value of ['Existing Structure', 'Encroachment']) expect(amrutColor('landuse', value, '#123456', true)).toBe('#123456')
  })
  it('cover every class of the legends', () => {
    for (const { classes } of MASTERPLAN_GROUPS) for (const [value] of classes) expect(value in AMRUT_MASTERPLAN, value).toBe(true)
    for (const { value } of LANDUSE_CLASSES) expect(value in AMRUT_LANDUSE, value).toBe(true)
  })
})

describe('sector land use legend', () => {
  it('has a picture of the standard for every coded symbol, and a colour for the others', async () => {
    const { amrutPicture } = await import('./amrutStyles.js')
    const { AMRUT_LANDUSE_LEGEND } = await import('./amrutColors.js')
    const rows = AMRUT_LANDUSE_LEGEND.flatMap(({ rows: list }) => list)
    expect(rows.length).toBeGreaterThan(30)
    for (const { code, color, label } of rows) {
      if (code) expect(typeof amrutPicture(code), label).toBe('string')
      else expect(color, label).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })
})

describe('field remarks in the plot details and the map', () => {
  it('the plot details show the remark and its note, only for a plot that has one', async () => {
    const { dssRows } = await import('../lib/popupFields.js')
    const withRemark = dssRows({ plotNumber: 'A1', sourceValues: { field_remark: 'Dispute reported', field_remark_text: 'Disputed Plots as per superviser', field_remark_points: '2' } })
    const names = withRemark.map(([name]) => name)
    expect(names).toEqual(expect.arrayContaining(['Field inspection remark (unverified)', 'Field note (as typed)', 'Field points on this plot', 'About this remark']))
    const without = dssRows({ plotNumber: 'A2', sourceValues: {} }).map(([name]) => name)
    expect(without.some((name) => name.startsWith('Field'))).toBe(false)
    expect(without).not.toContain('About this remark')
  })
  it('a plot with a remark gets a stronger outline in the colour of the remark', async () => {
    const { dssFeatureStyle } = await import('../lib/dssFeatureStyle.js')
    const plain = dssFeatureStyle({ theme: 'status', value: 'allotted', zoom: 17, selectedCount: 5 })
    const marked = dssFeatureStyle({ theme: 'status', value: 'allotted', zoom: 17, selectedCount: 5, remarkCode: 'dispute' })
    expect(marked.strokeWidth).toBeGreaterThan(plain.strokeWidth)
    expect(marked.strokeColor).toBe('#b71c1c')
    expect(marked.fillColor).toBe(plain.fillColor)   // the plot keeps its colour
  })
})
