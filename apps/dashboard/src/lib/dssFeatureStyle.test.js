import { describe, expect, it } from 'vitest'
import { themeColor, themeKey } from '../config/dssThemes.js'
import { dssFeatureStyle, withOpacity } from './dssFeatureStyle.js'

describe('DSS parcel colours', () => {
  it('groups the source spellings into one class', () => {
    expect(themeKey('status', ' Alloted ')).toBe('allotted')
    expect(themeKey('status', '')).toBe('unknown')
    expect(themeKey('status', 'Others')).toBe('other')
    expect(themeKey('propertyType', 'Non  Residential')).toBe('non residential')
    expect(themeKey('propertyType', '5425')).toBe('other')
    expect(themeKey('payment', undefined)).toBe('unavailable')
  })

  it('fills a plot with the colour of the chosen meaning', () => {
    expect(dssFeatureStyle({ theme: 'status', value: 'Vacant', zoom: 17, selectedCount: 20 }).fillColor)
      .toBe(themeColor('status', 'vacant'))
  })

  it('names a plot without a property type by its nature', () => {
    const colour = (nature) => dssFeatureStyle({ theme: 'propertyType', value: '', nature, zoom: 17, selectedCount: 20 })
    expect(colour('park').fillColor).toBe(themeColor('propertyType', 'x', 'park'))
    expect(colour('green-belt').fillColor).not.toBe(colour('park').fillColor)
    expect(colour('institutional').fillColor).not.toBe(colour(undefined).fillColor)
    expect(colour(undefined).missing).toBe(true)
  })

  it('adds dots to a part of the plots seen from far away, smaller dots for more plots, none for the whole map', () => {
    const style = (zoom, selectedCount) => dssFeatureStyle({ theme: 'status', value: 'Vacant', zoom, selectedCount })
    expect(style(14, 20).dot).toBe(true)
    expect(style(17, 20).dot).toBe(false)
    expect(style(14, 7883).dot).toBe(true) // the biggest road width group
    expect(style(14, 19197).dot).toBe(false)
    expect(style(14, 20).dotRadius).toBeGreaterThan(style(14, 1358).dotRadius)
    expect(style(14, 1358).dotRadius).toBeGreaterThan(style(14, 7883).dotRadius)
  })

  it('lets the imagery show through when zoomed in', () => {
    const at = (zoom) => dssFeatureStyle({ theme: 'status', value: 'Vacant', zoom, selectedCount: 20 }).fillOpacity
    expect(at(19)).toBeLessThan(at(16))
    expect(at(16)).toBeLessThan(at(13))
    expect(withOpacity('#f26b1d', 0.5)).toBe('rgba(242, 107, 29, 0.5)')
  })
})
