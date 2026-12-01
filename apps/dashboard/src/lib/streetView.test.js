import { fromLonLat } from 'ol/proj.js'
import { describe, expect, it } from 'vitest'
import { clickedLocation, streetViewUrl } from './streetView.js'

describe('clicked location', () => {
  it('turns the map point into latitude and longitude', () => {
    expect(clickedLocation(fromLonLat([80.96, 26.77]), 'EPSG:3857')).toEqual({ lat: 26.77, lon: 80.96 })
  })

  it('builds a Street View address without any key', () => {
    const url = streetViewUrl({ lat: 26.77, lon: 80.96 })
    expect(url).toBe('https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=26.77,80.96')
    expect(url).not.toContain('key=')
  })
})
