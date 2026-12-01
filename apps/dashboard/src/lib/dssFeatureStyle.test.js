import { describe, expect, it } from 'vitest'
import { themeColor, themeKey } from '../config/dssThemes.js'
import { dssFeatureStyle } from './dssFeatureStyle.js'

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

  it('adds dots only to small selections seen from far away', () => {
    expect(dssFeatureStyle({ theme: 'status', value: 'Vacant', zoom: 14, selectedCount: 20 }).dot).toBe(true)
    expect(dssFeatureStyle({ theme: 'status', value: 'Vacant', zoom: 17, selectedCount: 20 }).dot).toBe(false)
    expect(dssFeatureStyle({ theme: 'status', value: 'Vacant', zoom: 14, selectedCount: 5000 }).dot).toBe(false)
  })
})
