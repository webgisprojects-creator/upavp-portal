import { describe, expect, it } from 'vitest'
import { DSS_PLOTS_ID, clampDimming, dimmableLayers, opacityFactor } from './layerDimming.js'

describe('layer dimming in the Analysis', () => {
  const layers = [{ id: 'a', name: 'Roads' }, { id: 'b', name: 'Land use' }, { id: 'c', name: 'Railway Line' }]
  it('lists the Analysis plots first, then only the visible layers', () => {
    const list = dimmableLayers({ layers, visibleLayers: { a: true, b: false, c: true }, dssActive: true })
    expect(list.map(({ id }) => id)).toEqual([DSS_PLOTS_ID, 'a', 'c'])
    expect(dimmableLayers({ layers, visibleLayers: { a: true }, dssActive: false }).map(({ id }) => id)).toEqual(['a'])
  })
  it('keeps the dimming between 0 and 100', () => {
    expect([clampDimming(-5), clampDimming(42.4), clampDimming(180), clampDimming('x')]).toEqual([0, 42, 100, 0])
  })
  it('turns the dimming into the share of the layer that is kept', () => {
    expect(opacityFactor({}, 'a')).toBe(1)
    expect(opacityFactor({ a: 25 }, 'a')).toBe(0.75)
    expect(opacityFactor({ a: 100 }, 'a')).toBe(0)
  })
})
