import { describe, expect, it } from 'vitest'
import { dssFeatureStyle } from './dssFeatureStyle.js'

describe('dssFeatureStyle', () => {
  it('uses the SLD outline-only style below the zoom threshold', () => {
    expect(dssFeatureStyle({
      propertyType: 'Residential',
      status: 'Alloted',
      zoom: 15.9,
      zoomThreshold: 16,
      propertyStatusEnabled: false,
    })).toEqual({
      fillColor: 'rgba(0, 0, 0, 0)',
      fillOpacity: 1,
      strokeColor: '#777777',
      strokeWidth: 0.7,
    })
  })

  it.each([
    ['Non Residential', '#1376d2', 1],
    ['Residential', '#d363d5', 1],
    ['Vacant', '#915609', 0.6],
    ['Other or unspecified', '#d7f5ab', 1],
  ])('uses the SLD color and fill opacity for %s at the plot zoom', (propertyType, fillColor, fillOpacity) => {
    expect(dssFeatureStyle({
      propertyType,
      zoom: 16,
      zoomThreshold: 16,
      propertyStatusEnabled: false,
    })).toEqual({
      fillColor,
      fillOpacity,
      strokeColor: '#232323',
      strokeWidth: 1,
    })
  })

  it('uses administrative-status symbology when that map mode is enabled', () => {
    expect(dssFeatureStyle({
      status: 'Alloted',
      zoom: 16,
      zoomThreshold: 16,
      propertyStatusEnabled: true,
    }).fillColor).toBe('#18ced5')
  })
})
