import { describe, expect, it } from 'vitest'
import { schemeKey } from '../lib/vrindavan.js'
import { NO_SCHEME, SCHEME_CLASSES, schemeColor } from './schemeColors.js'

describe('scheme colours', () => {
  it('every listed spelling belongs to the scheme the dashboard recognises it as', () => {
    for (const { key, spellings } of SCHEME_CLASSES) {
      for (const name of spellings) expect([name, schemeKey(name)]).toEqual([name, key])
    }
  })

  it('gives each scheme its own colour and grey to plots without one', () => {
    expect(new Set(SCHEME_CLASSES.map(({ color }) => color)).size).toBe(SCHEME_CLASSES.length)
    expect(schemeColor(schemeKey(null))).toBe(NO_SCHEME.color)
    expect(schemeColor(schemeKey('vrindavan yojna 3'))).toBe('#e6c378')
  })
})
