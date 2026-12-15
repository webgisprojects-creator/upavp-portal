import { describe, expect, it } from 'vitest'
import { BASEMAP_Z_INDEX, autoTransparency, drawOrder, hasMapLegend, hasOpacitySlider, layerRole, topFirst } from './layerOrder.js'

// ids exactly as App.jsx defines them
const katra = ['katra-lulc', 'katra-cadastral', 'katra-scheme', 'katra-village']
const sikandra = ['sikandra-lulc', 'sikandra-cadastral', 'sikandra-railway', 'sikandra-scheme', 'sikandra-village']
const lucknow = [
  'vrindavan-village-boundary',
  'vrindavan-layout',
  'vrindavan-landuse',
  'vrindavan-village-cadastral',
  'vrindavan-sector-boundary',
  'dhara-28',
  'dhara-32',
  'vrindavan-masterplan-2031',
  'vrindavan-scheme-boundary',
]

describe('layer drawing order', () => {
  it('maps every id used by the dashboard to a role', () => {
    for (const id of [...katra, ...sikandra, ...lucknow]) expect(layerRole(id)).not.toBe('other')
  })

  it('draws the scheme outline above the village boundary, above cadastral, above LULC', () => {
    expect(drawOrder('katra-scheme')).toBeGreaterThan(drawOrder('katra-village'))
    expect(drawOrder('katra-village')).toBeGreaterThan(drawOrder('katra-cadastral'))
    expect(drawOrder('katra-cadastral')).toBeGreaterThan(drawOrder('katra-lulc'))
  })

  it('keeps the railway between the filled areas and the parcel lines', () => {
    expect(drawOrder('sikandra-railway')).toBeGreaterThan(drawOrder('sikandra-lulc'))
    expect(drawOrder('sikandra-railway')).toBeLessThan(drawOrder('sikandra-cadastral'))
  })

  it('puts the Vrindavan scheme outline above the Vrindavan layout', () => {
    expect(drawOrder('vrindavan-scheme-boundary')).toBeGreaterThan(drawOrder('vrindavan-layout'))
  })

  it('keeps the Masterplan behind every thematic layer but above the basemap', () => {
    expect(layerRole('vrindavan-masterplan-2031')).toBe('masterplan')
    expect(drawOrder('vrindavan-masterplan-2031')).toBeGreaterThan(BASEMAP_Z_INDEX.imagery)
    for (const id of lucknow.filter((layerId) => layerId !== 'vrindavan-masterplan-2031')) {
      expect(drawOrder('vrindavan-masterplan-2031')).toBeLessThan(drawOrder(id))
    }
    expect(drawOrder('vrindavan-scheme-boundary')).toBeGreaterThan(drawOrder('vrindavan-masterplan-2031'))
    expect(hasMapLegend('vrindavan-masterplan-2031')).toBe(true)
  })

  it('orders the whole Vrindavan stack: Masterplan < layout < sector 6 land use < cadastral < sector boundary < village boundary < scheme < Dhara', () => {
    const order = [
      'vrindavan-masterplan-2031',
      'vrindavan-layout',
      'vrindavan-landuse',
      'vrindavan-village-cadastral',
      'vrindavan-sector-boundary',
      'vrindavan-village-boundary',
      'vrindavan-scheme-boundary',
      'dhara-28',
    ]
    expect(topFirst(order.map((id) => ({ id }))).map(({ id }) => id)).toEqual([...order].reverse())
    // Dhara 32 lies inside Dhara 28, so it is drawn just above it, and both are above the scheme boundary
    expect(drawOrder('dhara-32')).toBeGreaterThan(drawOrder('dhara-28'))
    expect(drawOrder('dhara-32')).toBeGreaterThan(drawOrder('vrindavan-scheme-boundary'))
  })

  it('draws every village boundary outline above the plots', () => {
    expect(layerRole('vrindavan-village-boundary')).toBe('villagearea')
    expect(drawOrder('vrindavan-village-boundary')).toBeGreaterThan(drawOrder('vrindavan-layout'))
    expect(layerRole('katra-village')).toBe('village')
    expect(drawOrder('katra-village')).toBeGreaterThan(drawOrder('katra-cadastral'))
  })

  it('treats the sector 6 land use as a filled layer and the sector boundary as an outline', () => {
    expect(layerRole('vrindavan-landuse')).toBe('landuse')
    expect(layerRole('vrindavan-sector-boundary')).toBe('sector')
    expect(hasOpacitySlider('vrindavan-sector-boundary')).toBe(false)
  })

  it('offers a transparency slider only for the opaque filled layers', () => {
    expect([
      'katra-lulc',
      'vrindavan-layout',
      'vrindavan-landuse',
      'vrindavan-masterplan-2031',
    ].every(hasOpacitySlider)).toBe(true)
    expect(['katra-cadastral', 'katra-village', 'katra-scheme', 'vrindavan-village-boundary', 'dhara-28', 'dhara-32', 'vrindavan-village-cadastral'].some(hasOpacitySlider)).toBe(false)
  })

  it('includes the zoom-styled plot layout in the map legend', () => {
    expect([
      'vrindavan-layout',
      'vrindavan-scheme-boundary',
      'dhara-28',
      'dhara-32',
      'vrindavan-sector-boundary',
      'vrindavan-village-cadastral',
      'vrindavan-village-boundary',
    ].every(hasMapLegend)).toBe(true)
    expect(['katra-lulc', 'sikandra-railway'].some(hasMapLegend)).toBe(false)
    expect(hasMapLegend('vrindavan-landuse')).toBe(true)
  })

  it('draws the Vrindavan railway line over the plots and lists it in the legend', () => {
    expect(drawOrder('vrindavan-railway')).toBeGreaterThan(drawOrder('vrindavan-layout'))
    expect(hasMapLegend('vrindavan-railway')).toBe(true)
  })

  it('keeps all data above the basemap imagery and the hybrid place names above the data and highlights', () => {
    for (const id of [...katra, ...sikandra, ...lucknow]) {
      expect(drawOrder(id)).toBeGreaterThan(BASEMAP_Z_INDEX.imagery)
      expect(drawOrder(id)).toBeLessThan(BASEMAP_Z_INDEX.labels)
    }
    expect(BASEMAP_Z_INDEX.labels).toBeGreaterThan(1000)
  })

  it('starts each filled layer a little more transparent than the one above it', () => {
    expect(autoTransparency(['vrindavan-layout'])).toEqual({ 'vrindavan-layout': 0 })
    expect(autoTransparency(['vrindavan-masterplan-2031', 'vrindavan-layout', 'vrindavan-landuse']))
      .toEqual({ 'vrindavan-landuse': 0, 'vrindavan-layout': 15, 'vrindavan-masterplan-2031': 30 })
    expect(autoTransparency([])).toEqual({})
  })

  it('brings the layer in focus to the front of its own kind, areas under lines', () => {
    // a line in focus rises above all other lines
    expect(drawOrder('vrindavan-sector-boundary', ['vrindavan-sector-boundary'])).toBeGreaterThan(drawOrder('vrindavan-scheme-boundary'))
    expect(drawOrder('dhara-28', ['dhara-32', 'dhara-28'])).toBeLessThan(drawOrder('dhara-32', ['dhara-32', 'dhara-28']))
    // an area in focus rises above the other areas, but never above a line
    expect(drawOrder('vrindavan-landuse', ['vrindavan-landuse'])).toBeGreaterThan(drawOrder('vrindavan-roads'))
    expect(drawOrder('vrindavan-landuse', ['vrindavan-landuse'])).toBeLessThan(drawOrder('vrindavan-railway'))
    expect(drawOrder('vrindavan-landuse', ['vrindavan-landuse'])).toBeLessThan(drawOrder('vrindavan-sector-boundary'))
    // and without focus nothing changes
    expect(drawOrder('vrindavan-landuse')).toBe(drawOrder('vrindavan-landuse', []))
  })

  it('lists layers topmost first without changing the input', () => {
    const items = katra.map((id) => ({ id }))
    expect(topFirst(items).map(({ id }) => id)).toEqual(['katra-scheme', 'katra-village', 'katra-cadastral', 'katra-lulc'])
    expect(items.map(({ id }) => id)).toEqual(katra)
  })
})

describe('Dhara lines are above the scheme boundary', () => {
  it('always, also when the scheme boundary is the focus layer', async () => {
    const { drawOrder } = await import('./layerOrder.js')
    expect(drawOrder('dhara-28')).toBeGreaterThan(drawOrder('vrindavan-scheme-boundary'))
    expect(drawOrder('dhara-32')).toBeGreaterThan(drawOrder('dhara-28'))
    const focus = ['vrindavan-scheme-boundary']
    expect(drawOrder('dhara-28', focus)).toBeGreaterThan(drawOrder('vrindavan-scheme-boundary', focus))
    expect(drawOrder('dhara-32', ['dhara-32'])).toBeGreaterThan(drawOrder('vrindavan-scheme-boundary', ['dhara-32']))
  })
})
