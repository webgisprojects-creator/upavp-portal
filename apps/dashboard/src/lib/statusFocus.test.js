import { describe, expect, it } from 'vitest'
import { FOCUS_STATUSES, focusPlotColor, focusPlotLook, focusedStatus } from './statusFocus.js'
import { STATUS_ROW_COLORS, STATUS_ROWS } from '../config/statusRows.js'

const status = (className, extra = {}) => ({ className, categoryProperty: 'status', layer: 'Planning:vrindavan_layout', ...extra })

describe('status focus', () => {
  it('focuses a property status, only while the map is coloured by allotment status', () => {
    for (const name of FOCUS_STATUSES) expect(focusedStatus({ selection: status(name), statusColouring: true })).toBe(name)
    expect(focusedStatus({ selection: status('Alloted'), statusColouring: false })).toBe('')
    expect(focusedStatus({ selection: null, statusColouring: true })).toBe('')
  })
  it('leaves Public land, other charts and sub-classes to the usual highlight', () => {
    expect(focusedStatus({ selection: status('Public land'), statusColouring: true })).toBe('')
    expect(focusedStatus({ selection: { className: 'Residential', categoryProperty: 'property_t', layer: 'x' }, statusColouring: true })).toBe('')
    expect(focusedStatus({ selection: status('Alloted', { subClassName: 'x' }), statusColouring: true })).toBe('')
    expect(focusedStatus({ selection: status('Alloted'), statusColouring: true, layer: 'Other:layer' })).toBe('')
  })
  it('fills a plot with the colour of its property type, the colours of the chart rows', () => {
    expect(focusPlotColor('Residential')).toBe(STATUS_ROW_COLORS[STATUS_ROWS.residential])
    expect(focusPlotColor('Non Residential')).toBe(STATUS_ROW_COLORS[STATUS_ROWS.nonResidential])
    for (const value of [null, '', 'Vacant', 'Others', '5425']) expect(focusPlotColor(value), String(value)).toBe(STATUS_ROW_COLORS[STATUS_ROWS.notRecorded])
  })
  it('adds a dot to a small selection seen from far away, not to a big one or a close view', () => {
    const look = (zoom, count) => focusPlotLook({ propertyType: 'Residential', zoom, count, opacity: 0.8 })
    expect(look(14, 20).dot).toBe(true)
    expect(look(17, 20).dot).toBe(false)
    expect(look(14, 14642).dot).toBe(false)
    expect(look(14, 20).fillOpacity).toBe(0.8)
  })
})
