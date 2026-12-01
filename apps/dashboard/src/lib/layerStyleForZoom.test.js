import { describe, expect, it } from 'vitest'
import { layerStyleForZoom } from './layerStyleForZoom.js'

const layoutLayer = {
  zoomStyle: {
    threshold: 16,
    style: 'property-type',
    statusStyle: 'administrative-status',
  },
}

describe('layerStyleForZoom', () => {
  it('uses the default style below the zoom threshold', () => {
    expect(layerStyleForZoom(layoutLayer, 15.99, false)).toBe('')
  })

  it('uses the zoom-specific style at and above the threshold', () => {
    expect(layerStyleForZoom(layoutLayer, 16, false)).toBe('property-type')
  })

  it('uses the administrative-status style when status symbology is enabled', () => {
    expect(layerStyleForZoom(layoutLayer, 12, true)).toBe('administrative-status')
  })

  it('leaves layers without zoom styles unchanged', () => {
    expect(layerStyleForZoom({}, 18, false)).toBe('')
  })
})
