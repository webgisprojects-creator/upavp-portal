import { describe, expect, it } from 'vitest'
import { makeProjector, normalisePlot } from './groupHousing.js'

describe('group housing 3D', () => {
  it('matches plot numbers however they are spaced', () => {
    expect(normalisePlot(' 4a/gh-05 ')).toBe('4A/GH-05')
  })
  it('projects flat ground and height without any graphics card', () => {
    const flat = makeProjector({ size: [100, 100], mpp: 1 }, 0, 0)
    expect(flat.point([60, 70])).toEqual([10, 20])
    const leaning = makeProjector({ size: [100, 100], mpp: 1 }, 0, 60)
    const [, ground] = leaning.point([50, 50])
    const [, roof] = leaning.point([50, 50], 10)
    expect(roof).toBeLessThan(ground) // higher things are drawn further up
  })
})
