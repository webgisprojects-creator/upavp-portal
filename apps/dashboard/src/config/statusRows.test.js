import { describe, expect, it } from 'vitest'
import { STATUS_ROWS, STATUS_ROW_ORDER, colorOfRow, statusRowOf } from './statusRows.js'
import { DSS_THEMES } from './dssThemes.js'
import { isGreen } from './semanticColors.js'

describe('status rows (from property_t only)', () => {
  it('reads the property type as it is recorded', () => {
    expect(statusRowOf('Residential')).toBe(STATUS_ROWS.residential)
    expect(statusRowOf(' residential ')).toBe(STATUS_ROWS.residential)
    expect(statusRowOf('Non Residential')).toBe(STATUS_ROWS.nonResidential)
    expect(statusRowOf('NON  RESIDENTIAL')).toBe(STATUS_ROWS.nonResidential)
  })
  it('anything that is not a type is "Type not recorded"', () => {
    for (const value of [null, undefined, '', '  ', 'null', 'Vacant', 'Others', '5425']) expect(statusRowOf(value), String(value)).toBe(STATUS_ROWS.notRecorded)
  })
  it('lists the rows in a fixed order', () => {
    expect(STATUS_ROW_ORDER).toEqual(['Residential', 'Non-residential', 'Type not recorded'])
  })
  it('the colours are the Property type colours, and none is green', () => {
    const theme = Object.fromEntries(DSS_THEMES.propertyType.classes.map(({ key, color }) => [key, color]))
    expect(colorOfRow(STATUS_ROWS.residential)).toBe(theme.residential)
    expect(colorOfRow(STATUS_ROWS.nonResidential)).toBe(theme['non residential'])
    for (const name of STATUS_ROW_ORDER) expect(isGreen(colorOfRow(name)), name).toBe(false)
  })
})
