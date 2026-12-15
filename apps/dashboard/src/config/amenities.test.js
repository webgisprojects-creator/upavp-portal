import { describe, expect, it } from 'vitest'
import { AMENITY_CATEGORIES, amenityColor, amenityCounts, amenityRows } from './amenities.js'

describe('amenities', () => {
  it('have a colour that is never a green, and an unknown kind still gets one', () => {
    for (const color of Object.values(AMENITY_CATEGORIES)) {
      const value = parseInt(color.slice(1), 16); const r = value >> 16; const g = (value >> 8) & 255; const b = value & 255
      expect(g > r + 30 && g > b + 30, color).toBe(false)         // not a green
    }
    expect(amenityColor('Something new')).toMatch(/^#[0-9a-f]{6}$/i)
  })
  it('count by kind, largest first', () => {
    const features = ['Education', 'ATM / Bank', 'Education'].map((category) => ({ properties: { category } }))
    expect(amenityCounts({ features }).map(({ category, count }) => [category, count])).toEqual([['Education', 2], ['ATM / Bank', 1]])
  })
  it('show in the popup only what the amenity has, and say where it comes from', () => {
    const rows = amenityRows({ category: 'Education', name: 'A School', address: null, phone: '', source: 'OSM' })
    expect(rows.map(([name]) => name)).toEqual(['Type', 'Name', 'Source'])
    expect(rows.at(-1)[1]).toContain('OpenStreetMap')
    expect(amenityRows({ category: 'Hotel', source: 'DB' }).at(-1)[1]).toBe('UPAVP database')
  })
})

describe('amenity icons', () => {
  it('grow with the zoom and never shrink', async () => {
    const { amenityIconSize, amenityIconUrl, amenityCql } = await import('./amenities.js')
    const sizes = [16, 17, 18, 19, 20, 21].map(amenityIconSize)
    expect(sizes).toEqual([12, 15, 19, 24, 30, 30])
    expect(typeof amenityIconUrl('Education')).toBe('string')
    expect(typeof amenityIconUrl('A kind nobody planned')).toBe('string')   // a default picture
    expect(amenityCql(['Education', 'Hotel'], new Set())).toBe('')
    expect(amenityCql(['Education', 'Hotel'], new Set(['Hotel']))).toBe("category IN ('Education')")
  })
})
