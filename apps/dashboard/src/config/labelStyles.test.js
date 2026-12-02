import { describe, expect, it } from 'vitest'
import { LABELLED, geometryStyle, labelRequest } from './labelStyles.js'

describe('names drawn together on top', () => {
  it('asks for the shapes-only version of a style', () => {
    expect(geometryStyle('vrindavan-layout', '')).toBe('Planning:vrindavan_layout_default_geom')
    expect(geometryStyle('vrindavan-layout', 'Planning:vrindavan_layout_status')).toBe('Planning:vrindavan_layout_status_geom')
    expect(geometryStyle('vrindavan-roads', '')).toBe('Planning:vr_roads_geom')
    // layers without names keep their style
    expect(geometryStyle('dhara-32', '')).toBe('')
    expect(geometryStyle('katra-lulc', 'x')).toBe('x')
  })

  it('builds ONE request for the names of all visible labelled layers', () => {
    const layers = [
      { id: 'vrindavan-layout', layer: 'Planning:vrindavan_layout' },
      { id: 'vrindavan-roads', layer: 'Planning:vrindavan_roads' },
      { id: 'dhara-32', layer: 'Planning:dhara32' },
    ]
    const request = labelRequest(layers, { 'vrindavan-layout': true, 'vrindavan-roads': true, 'dhara-32': true })
    expect(request.LAYERS).toBe('Planning:vrindavan_layout,Planning:vrindavan_roads')
    expect(request.STYLES).toBe(`${LABELLED['vrindavan-layout'].labels},${LABELLED['vrindavan-roads'].labels}`)
    expect(request.CQL_FILTER).toBeUndefined()
  })

  it('keeps one filter per layer, in the same order', () => {
    const layers = [{ id: 'vrindavan-layout', layer: 'a' }, { id: 'vrindavan-roads', layer: 'b' }]
    const request = labelRequest(layers, { 'vrindavan-layout': true, 'vrindavan-roads': true }, { 'vrindavan-layout': "sector='Sector 5'" })
    expect(request.CQL_FILTER).toBe("sector='Sector 5';INCLUDE")
  })

  it('leaves out the names of a quiet layer', () => {
    const layers = [{ id: 'vrindavan-layout', layer: 'a' }, { id: 'vrindavan-masterplan-2031', layer: 'b' }]
    const request = labelRequest(layers, { 'vrindavan-layout': true, 'vrindavan-masterplan-2031': true }, {}, ['vrindavan-layout'])
    expect(request.LAYERS).toBe('b')
  })

  it('asks for nothing when no labelled layer is on', () => {
    expect(labelRequest([{ id: 'dhara-32', layer: 'x' }], { 'dhara-32': true })).toBeNull()
  })
})
