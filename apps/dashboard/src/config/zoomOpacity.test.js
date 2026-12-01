import { describe, expect, it } from 'vitest'
import { ZOOM_OPACITY, opacityAtZoom, scaleAtZoom, sldFillOpacity } from './zoomOpacity.js'

describe('zoom dependent fill opacity', () => {
  it('lets the imagery show through more the closer the map is', () => {
    for (const name of Object.keys(ZOOM_OPACITY)) {
      const values = [12, 14, 15, 16, 17, 18, 19].map((zoom) => opacityAtZoom(name, zoom))
      expect([...values].sort((a, b) => b - a)).toEqual(values)
      expect(Math.min(...values)).toBeGreaterThanOrEqual(0.3)
      expect(Math.max(...values)).toBeLessThanOrEqual(0.95)
    }
  })

  it('keeps a layer above another one lighter than the layer below', () => {
    for (const zoom of [13, 15, 17, 19]) expect(opacityAtZoom('landuse', zoom)).toBeLessThan(opacityAtZoom('plots', zoom))
  })

  it('uses scales that grow with every step, as the map server needs', () => {
    for (const [, ...steps] of Object.values(ZOOM_OPACITY)) {
      const scales = steps.map(([scale]) => scale)
      expect([...scales].sort((a, b) => a - b)).toEqual(scales)
    }
    expect(Math.round(scaleAtZoom(16))).toBe(8531)
    expect(sldFillOpacity('plots')).toContain('Categorize')
  })
})
