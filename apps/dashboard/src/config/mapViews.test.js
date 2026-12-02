import { describe, expect, it } from 'vitest'
import { DEFAULT_VIEW, MAP_VIEWS, viewVisibility } from './mapViews.js'

const ALL = ['vrindavan-masterplan-2031', 'vrindavan-layout', 'vrindavan-landuse', 'vrindavan-roads', 'vrindavan-railway', 'vrindavan-scheme-boundary',
  'vrindavan-sector-boundary', 'vrindavan-village-cadastral', 'vrindavan-village-boundary', 'dhara-28', 'dhara-32']

describe('map views', () => {
  it('only name layers that exist, and keep every view small', () => {
    for (const view of MAP_VIEWS) {
      expect(view.layers.every((id) => ALL.includes(id))).toBe(true)
      expect(view.layers.length).toBeLessThanOrEqual(5)
    }
    expect(MAP_VIEWS.some(({ id }) => id === DEFAULT_VIEW)).toBe(true)
  })

  it('switches everything else off', () => {
    const shown = viewVisibility('acquisition', ALL)
    expect(shown['dhara-32']).toBe(true)
    expect(shown['vrindavan-layout']).toBe(false)
    expect(Object.values(shown).filter(Boolean)).toHaveLength(5)
  })

  it('never shows a Dhara line without the cadastral that explains it', () => {
    for (const view of MAP_VIEWS.filter(({ layers }) => layers.some((id) => id.startsWith('dhara')))) {
      expect(view.layers).toContain('vrindavan-village-cadastral')
    }
  })
})
