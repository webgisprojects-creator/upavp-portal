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
