import { transformExtent } from 'ol/proj.js'
import { describe, expect, it } from 'vitest'
import { BASEMAP_Z_INDEX, drawOrder } from './layerOrder.js'
import { ORTHOPHOTO, showsOrthophoto } from './orthophoto.js'

describe('Vrindavan orthophoto', () => {
  it('is used only for satellite and hybrid', () => {
    expect(['satellite', 'hybrid', 'osm', 'none'].map(showsOrthophoto)).toEqual([true, true, false, false])
  })

  it('covers Vrindavan and lies between the satellite imagery and every data layer', () => {
    const [west, south, east, north] = transformExtent(ORTHOPHOTO.extent, 'EPSG:3857', 'EPSG:4326')
    expect(west < 80.96 && east > 80.96 && south < 26.77 && north > 26.77).toBe(true)
    expect(BASEMAP_Z_INDEX.orthophoto).toBeGreaterThan(BASEMAP_Z_INDEX.imagery)
    expect(BASEMAP_Z_INDEX.orthophoto).toBeLessThan(drawOrder('vrindavan-masterplan-2031'))
  })
})
