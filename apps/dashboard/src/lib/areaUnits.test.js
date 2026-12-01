import { describe, expect, it } from 'vitest'
import { squareMetersToHectares } from './areaUnits.js'

describe('squareMetersToHectares', () => {
  it('converts square metres to hectares', () => {
    expect(squareMetersToHectares(10_000)).toBe(1)
    expect(squareMetersToHectares(2_500)).toBe(0.25)
  })
})
