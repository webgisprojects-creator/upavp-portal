import { useEffect, useRef, useState } from 'react'
import Map from 'ol/Map.js'
import View from 'ol/View.js'
import TileLayer from 'ol/layer/Tile.js'
import ImageLayer from 'ol/layer/Image.js'
import XYZ from 'ol/source/XYZ.js'
import ImageWMS from 'ol/source/ImageWMS.js'
import VectorSource from 'ol/source/Vector.js'
import { unByKey } from 'ol/Observable.js'
import { fromLonLat, transformExtent } from 'ol/proj.js'
import { createEmpty, extend, isEmpty } from 'ol/extent.js'
import GeoJSON from 'ol/format/GeoJSON.js'
import VectorLayer from 'ol/layer/Vector.js'
import Fill from 'ol/style/Fill.js'
import Stroke from 'ol/style/Stroke.js'
import Style from 'ol/style/Style.js'
import { BASEMAP_Z_INDEX, drawOrder, hasMapLegend, hasOpacitySlider, topFirst } from '../config/layerOrder.js'
import { buildChartHighlightFilter } from '../lib/chartHighlightFilter.js'
import { dssFeatureStyle } from '../lib/dssFeatureStyle.js'
import { fetchDssWithRetry } from '../lib/dssAnalysis.js'
import { getLegendGraphicUrl } from '../lib/legendGraphic.js'
import { layerStyleForZoom } from '../lib/layerStyleForZoom.js'
import MapInfoControl from './MapInfoControl.jsx'
import MapPopup from './MapPopup.jsx'
import { retryingImageLoader } from '../lib/imageRetry.js'
import 'ol/ol.css'
import { API_BASE, WMS_URL } from '../lib/paths.js'

const geoserverUrl =
  WMS_URL
const geoserverWfsUrl = geoserverUrl.replace(/\/wms(?=\?|$)/i, '/wfs')
const apiBaseUrl = API_BASE

const cityCenters = {
  katra: { center: [81.9624, 25.8882], zoom: 14.5 },
  majhola: { center: [78.7215, 28.8425], zoom: 14.5 },
  hardoi: { center: [80.1447, 27.386779], zoom: 15.5 },
  ayodhya: { center: [82.2149, 26.7644], zoom: 14.5 },
  barabanki: { center: [81.1810, 26.9227], zoom: 15.5 },
  sikandra: { center: [77.9695, 27.1980], zoom: 14.5 },
  unnao: { center: [80.4734, 26.5195], zoom: 14.5 },
  lucknow: { center: [80.9626, 26.7677], zoom: 14 },
}

const imageryUrl =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const referenceUrl =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'

function createBaseLayers() {
  return {
    osm: new TileLayer({
      source: new XYZ({
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attributions: '&copy; OpenStreetMap contributors',
        crossOrigin: 'anonymous',
      }),
      zIndex: BASEMAP_Z_INDEX.imagery,
      visible: false,
    }),
    satellite: new TileLayer({
      source: new XYZ({
        url: imageryUrl,
        attributions: 'Tiles &copy; Esri',
        crossOrigin: 'anonymous',
      }),
      zIndex: BASEMAP_Z_INDEX.imagery,
      visible: false,
    }),
    hybridImagery: new TileLayer({
      source: new XYZ({
        url: imageryUrl,
        attributions: 'Tiles &copy; Esri',
        crossOrigin: 'anonymous',
      }),
      zIndex: BASEMAP_Z_INDEX.imagery,
      visible: true,
    }),
    hybridLabels: new TileLayer({
      source: new XYZ({
        url: referenceUrl,
        attributions: 'Labels &copy; Esri',
        crossOrigin: 'anonymous',
      }),
      zIndex: BASEMAP_Z_INDEX.labels, // above the (opaque) data layers, otherwise the place names are never visible
      visible: false,
    }),
  }
}

// Geometry of one chart category, for the yellow highlight. Only the geometry column is requested (the highlight needs no
// attributes) and in EPSG:4326 so GeoServer does not have to reproject; the browser reprojects.
async function fetchCategoryGeometry(layer, cqlFilter, signal) {
  const base = {
    service: 'WFS',
    version: '1.1.0',
    request: 'GetFeature',
    typeName: layer,
    outputFormat: 'application/json',
    srsName: 'EPSG:4326',
    CQL_FILTER: cqlFilter,
    maxFeatures: '100000',
  }
  let status = 0
  for (const extra of [{ propertyName: 'geom' }, {}]) {
    const response = await fetch(`${geoserverWfsUrl}?${new URLSearchParams({ ...base, ...extra })}`, { signal })
    status = response.status
    if (response.ok) {
      const data = JSON.parse(await response.text())
      if (Array.isArray(data.features)) return data
    }
  }
  throw new Error(`GeoServer returned HTTP ${status}.`)
}

function withAlpha(hex, alpha) {
  const value = String(hex).replace('#', '')
  if (!/^[\da-f]{6}$/i.test(value)) return `rgba(174, 182, 188, ${alpha})`
  const number = Number.parseInt(value, 16)
  return `rgba(${number >> 16}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`
}

function MapContainer({
  basemap,
  city,
  layers,
  visibleLayers,
  layerTransparency,
  selectedLulcCategory,
  propertyStatusEnabled,
  onMapReady,
  onZoomChange,
  onSelectionLoadingChange,
  layerFilters,
  focusRequest,
  dssSelection,
  dssRowSelection,
}) {
  const targetRef = useRef(null)
  const mapRef = useRef(null)
  const baseLayersRef = useRef(null)
  const wmsLayersRef = useRef({})
  const highlightSourceRef = useRef(null)
  const categoryHighlightSourceRef = useRef(null)
  const layerConfigRef = useRef({ layers, visibleLayers, dssSelection, propertyStatusEnabled })
  const identifyRequestRef = useRef(0)
  const dssRequestRef = useRef(null)
  const dssSourceRef = useRef(null)
  const dssLayerRef = useRef(null)
  const dssRowRequestRef = useRef(null)
  const [mapInstance, setMapInstance] = useState(null)
  const [failedLayers, setFailedLayers] = useState({})
  const [selectionError, setSelectionError] = useState('')
  const [selectionLoading, setSelectionLoading] = useState(false)
  const initialCityRef = useRef(city) // the map opens on the remembered city (no flash of another city after a refresh)
  const highlightCacheRef = useRef(new Map()) // category geometry already downloaded: selecting it again is instant
  const [popup, setPopup] = useState(null)

  useEffect(() => {
    layerConfigRef.current = { layers, visibleLayers, dssSelection, propertyStatusEnabled }
    dssLayerRef.current?.changed()
  }, [layers, visibleLayers, dssSelection, propertyStatusEnabled])

  useEffect(() => {
    onSelectionLoadingChange?.(selectionLoading)
  }, [onSelectionLoadingChange, selectionLoading])

  useEffect(() => {
    highlightSourceRef.current?.clear()
    categoryHighlightSourceRef.current?.clear()
  }, [city, layers, visibleLayers])

  useEffect(() => {
    const mapTarget = targetRef.current
    if (!mapTarget) return undefined

    const baseLayers = createBaseLayers()
    const map = new Map({
      target: mapTarget,
      layers: [
        baseLayers.osm,
        baseLayers.satellite,
        baseLayers.hybridImagery,
        baseLayers.hybridLabels,
      ],
      view: new View({
        center: fromLonLat((cityCenters[initialCityRef.current] ?? cityCenters.katra).center),
        zoom: (cityCenters[initialCityRef.current] ?? cityCenters.katra).zoom,
      }),
    })
    const highlightSource = new VectorSource()
    const highlightLayer = new VectorLayer({
      source: highlightSource,
      style: new Style({
        fill: new Fill({ color: 'rgba(255, 235, 59, 0.48)' }),
        stroke: new Stroke({ color: '#e53900', width: 4 }),
      }),
    })
    highlightLayer.setZIndex(1000)
    map.addLayer(highlightLayer)

    const categoryHighlightSource = new VectorSource()
    const categoryHighlightLayer = new VectorLayer({
      source: categoryHighlightSource,
      className: 'lulc-selected-category-layer',
      style: new Style({
        fill: new Fill({ color: 'rgba(255, 235, 59, 0.48)' }),
        stroke: new Stroke({ color: '#e53900', width: 4 }),
      }),
    })
    categoryHighlightLayer.setZIndex(900)
    map.addLayer(categoryHighlightLayer)

    const dssSource = new VectorSource()
    const dssLayer = new VectorLayer({
      source: dssSource,
      visible: false,
      style: (feature) => {
        const layoutLayer = layerConfigRef.current.layers.find(({ id }) => id === 'vrindavan-layout')
        const style = dssFeatureStyle({
          propertyType: feature.get('property_t'),
          status: feature.get('status'),
          zoom: map.getView().getZoom() ?? 0,
          zoomThreshold: layoutLayer?.zoomStyle?.threshold ?? 16,
          propertyStatusEnabled: layerConfigRef.current.propertyStatusEnabled,
        })
        const fillColor = style.fillOpacity === 1
          ? style.fillColor
          : withAlpha(style.fillColor, style.fillOpacity)
        return new Style({
          fill: new Fill({ color: fillColor }),
          stroke: new Stroke({ color: style.strokeColor, width: style.strokeWidth }),
        })
      },
    })
    dssLayer.setZIndex(850)
    map.addLayer(dssLayer)

    mapRef.current = map
    setMapInstance(map)
    onMapReady(map)
    baseLayersRef.current = baseLayers
    highlightSourceRef.current = highlightSource
    categoryHighlightSourceRef.current = categoryHighlightSource
    dssSourceRef.current = dssSource
    dssLayerRef.current = dssLayer
    const clickKey = map.on('singleclick', async (event) => {
      if (map.get('measurementMode')) return

      const requestId = identifyRequestRef.current + 1
      identifyRequestRef.current = requestId
      highlightSource.clear()
      const dssFeature = map.forEachFeatureAtPixel(
        event.pixel,
        (feature) => feature,
        { layerFilter: (layer) => layer === dssLayer, hitTolerance: 4 },
      )
      if (dssFeature) {
        highlightSource.addFeature(dssFeature.clone())
        const selection = layerConfigRef.current.dssSelection
        if (!selection) return
        setPopup({ loading: true, features: [], error: '' })
        try {
          const response = await fetchDssWithRetry(`${apiBaseUrl}/dss/feature-details`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              analysisId: selection.analysisId,
              filters: selection.filters,
              gid: dssFeature.getId(),
            }),
            signal: AbortSignal.timeout(30000),
          })
          const text = await response.text()
          let result
          try {
            result = JSON.parse(text)
          } catch {
            throw new Error('DSS feature details API returned an invalid response.')
          }
          if (!response.ok) {
            throw new Error(result.error || `DSS feature details API returned HTTP ${response.status}.`)
          }
          if (!result.properties || typeof result.properties !== 'object') {
            throw new Error('DSS feature details API did not return parcel attributes.')
          }
          if (requestId === identifyRequestRef.current) {
            const properties = { ...result.properties }
            delete properties.mapColorKey
            delete properties.mapColorDomain
            setPopup({
              loading: false,
              features: [{ layerName: 'UPAVP layout record', properties }],
              error: '',
            })
          }
        } catch (error) {
          if (requestId === identifyRequestRef.current) {
            setPopup({
              loading: false,
              features: [],
              error: error instanceof Error ? error.message : 'Unable to load layout record details.',
            })
          }
        }
        return
      }
      setPopup({ loading: true, features: [], error: '' })

      const { layers: currentLayers, visibleLayers: currentVisibility } = layerConfigRef.current
      const activeLayers = topFirst(currentLayers)
        .filter(({ id }) => currentVisibility[id])
        .map((item) => ({ ...item, mapLayer: wmsLayersRef.current[item.id] }))
        .filter(({ mapLayer }) => mapLayer?.getVisible())

      if (!activeLayers.length) {
        setPopup({ loading: false, features: [], error: '' })
        return
      }

      try {
        const responses = await Promise.all(
          activeLayers.map(async (item) => {
            const source = item.mapLayer.getSource()
            const url = source.getFeatureInfoUrl(
              event.coordinate,
              map.getView().getResolution(),
              map.getView().getProjection(),
              { INFO_FORMAT: 'application/json', FEATURE_COUNT: 10 },
            )
            if (!url) return []

            const response = await fetch(url)
            const responseText = await response.text()
            if (!response.ok) {
              throw new Error(`GeoServer returned HTTP ${response.status}: ${responseText}`)
            }
            if (!response.headers.get('content-type')?.includes('json')) {
              const errorDocument = new DOMParser().parseFromString(responseText, 'text/xml')
              const serviceException = errorDocument.querySelector('ServiceException')
              const message =
                serviceException?.textContent?.trim() ||
                'GeoServer returned a non-JSON response for feature information.'
              throw new Error(message)
            }

            const data = JSON.parse(responseText)
            return {
              popupFeatures: (data.features ?? []).map((feature) => ({
                layerName: item.name,
                properties: feature.properties ?? {},
              })),
              highlightFeatures: new GeoJSON().readFeatures(data, {
                featureProjection: map.getView().getProjection(),
              }),
            }
          }),
        )

        if (identifyRequestRef.current === requestId) {
          highlightSource.addFeatures(responses.flatMap(({ highlightFeatures }) => highlightFeatures))
          setPopup({
            loading: false,
            features: responses.flatMap(({ popupFeatures }) => popupFeatures),
            error: '',
          })
        }
      } catch (error) {
        if (identifyRequestRef.current === requestId) {
          setPopup({
            loading: false,
            features: [],
            error: error instanceof Error ? error.message : 'Unable to query GeoServer.',
          })
        }
      }
    })

    return () => {
      unByKey(clickKey)
      identifyRequestRef.current += 1
      map.setTarget(undefined)
      mapRef.current = null
      setMapInstance(null)
      onMapReady(null)
      baseLayersRef.current = null
      highlightSourceRef.current = null
      categoryHighlightSourceRef.current = null
      dssSourceRef.current = null
      dssLayerRef.current = null
      dssRequestRef.current?.abort()
      dssRequestRef.current = null
      dssRowRequestRef.current?.abort()
      dssRowRequestRef.current = null
      wmsLayersRef.current = {}
    }
  }, [onMapReady])

  useEffect(() => {
    const map = mapRef.current
    const baseLayers = baseLayersRef.current
    if (!map || !baseLayers) return

    baseLayers.osm.setVisible(basemap === 'osm')
    baseLayers.satellite.setVisible(basemap === 'satellite')
    baseLayers.hybridImagery.setVisible(basemap === 'hybrid')
    baseLayers.hybridLabels.setVisible(basemap === 'hybrid')
  }, [basemap])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    map.getView().animate({
      center: fromLonLat(cityCenters[city].center),
      zoom: cityCenters[city].zoom,
      duration: 400,
    })
  }, [city])

  useEffect(() => {
    const map = mapInstance
    const source = dssSourceRef.current
    const layer = dssLayerRef.current
    if (!map || !source || !layer) return undefined

    source.clear()
    setSelectionError('')
    setPopup(null)
    identifyRequestRef.current += 1
    highlightSourceRef.current?.clear()
    layer.setVisible(Boolean(dssSelection))
    if (!dssSelection) {
      dssRequestRef.current?.abort()
      return undefined
    }

    const selection = {
      analysisId: dssSelection.analysisId,
      filters: dssSelection.filters,
    }
    if (dssSelection.extent?.length === 4 && dssSelection.extent.every(Number.isFinite)) {
      const extent = transformExtent(dssSelection.extent, 'EPSG:4326', map.getView().getProjection())
      if (extent.every(Number.isFinite)) {
        map.getView().fit(extent, {
          padding: [70, 70, 70, 70],
          maxZoom: 17,
          duration: 0,
        })
      }
    }

    let inFlightKey = null
    let loadedKey = null

    async function loadVisibleFeatures() {
      const size = map.getSize()
      if (!size) return
      const mapExtent = map.getView().calculateExtent(size)
      const rawBbox = transformExtent(mapExtent, map.getView().getProjection(), 'EPSG:4326')
      const bbox = [
        Math.max(-180, rawBbox[0]),
        Math.max(-90, rawBbox[1]),
        Math.min(180, rawBbox[2]),
        Math.min(90, rawBbox[3]),
      ]
      if (!bbox.every(Number.isFinite) || bbox[0] >= bbox[2] || bbox[1] >= bbox[3]) return

      const simplifyToleranceMeters = Math.min(
        5,
        Math.max(0.1, (map.getView().getResolution() ?? 1) * 0.35),
      )
      const requestBody = { ...selection, bbox, simplifyToleranceMeters }
      const requestKey = JSON.stringify(requestBody)
      if (requestKey === inFlightKey || requestKey === loadedKey) return

      dssRequestRef.current?.abort()
      const controller = new AbortController()
      dssRequestRef.current = controller
      inFlightKey = requestKey
      try {
        const response = await fetchDssWithRetry(`${apiBaseUrl}/dss/map-features`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
        })
        const text = await response.text()
        let result
        try {
          result = JSON.parse(text)
        } catch {
          throw new Error('DSS map API returned an invalid response.')
        }
        if (!response.ok) throw new Error(result.error || `DSS map API returned HTTP ${response.status}.`)
        if (!Array.isArray(result.features)) throw new Error('DSS map API did not return selected parcel features.')

        if (!controller.signal.aborted) {
          source.clear()
          source.addFeatures(new GeoJSON().readFeatures(result, {
            dataProjection: 'EPSG:4326',
            featureProjection: map.getView().getProjection(),
          }).filter((feature) => feature.getGeometry()))
          loadedKey = requestKey
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setSelectionError(error instanceof Error ? error.message : 'Unable to load DSS map features.')
        }
      } finally {
        if (inFlightKey === requestKey) inFlightKey = null
      }
    }

    let loadTimer
    const scheduleLoad = () => {
      clearTimeout(loadTimer)
      loadTimer = setTimeout(loadVisibleFeatures, 120)
    }

    const moveKey = map.on('moveend', scheduleLoad)
    scheduleLoad()
    return () => {
      unByKey(moveKey)
      clearTimeout(loadTimer)
      dssRequestRef.current?.abort()
      source.clear()
      layer.setVisible(false)
    }
  }, [dssSelection, mapInstance])

  useEffect(() => {
    const map = mapInstance
    if (!map) return undefined

    setSelectionError('')
    dssRowRequestRef.current?.abort()
    if (!dssRowSelection) return undefined

    const controller = new AbortController()
    dssRowRequestRef.current = controller
    async function loadSelectedFeature() {
      try {
        const response = await fetchDssWithRetry(`${apiBaseUrl}/dss/feature-details`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            analysisId: dssRowSelection.analysisId,
            filters: dssRowSelection.filters,
            gid: dssRowSelection.gid,
            includeGeometry: true,
          }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
        })
        const text = await response.text()
        let result
        try {
          result = JSON.parse(text)
        } catch {
          throw new Error('DSS feature details API returned an invalid response.')
        }
        if (!response.ok) {
          throw new Error(result.error || `DSS feature details API returned HTTP ${response.status}.`)
        }
        if (!result.geometry) {
          throw new Error('The selected property does not have map geometry.')
        }
        const feature = new GeoJSON().readFeature({
          type: 'Feature',
          geometry: result.geometry,
          properties: {},
        }, {
          dataProjection: 'EPSG:4326',
          featureProjection: map.getView().getProjection(),
        })
        const geometry = feature.getGeometry()
        if (!geometry) throw new Error('The selected property has invalid map geometry.')
        if (controller.signal.aborted) return

        highlightSourceRef.current?.clear()
        highlightSourceRef.current?.addFeature(feature)
        map.getView().fit(geometry.getExtent(), {
          size: map.getSize(),
          padding: [90, 90, 90, 90],
          maxZoom: 19,
          duration: 450,
        })
      } catch (error) {
        if (!controller.signal.aborted) {
          setSelectionError(error instanceof Error ? error.message : 'Unable to highlight the selected property.')
        }
      }
    }

    loadSelectedFeature()
    return () => {
      controller.abort()
      if (dssRowRequestRef.current === controller) dssRowRequestRef.current = null
    }
  }, [dssRowSelection, mapInstance])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const activeIds = new Set(layers.map(({ id }) => id))
    Object.entries(wmsLayersRef.current).forEach(([id, layer]) => {
      layer.setVisible(activeIds.has(id) && Boolean(visibleLayers[id]))
    })

    if (!geoserverUrl) {
      return
    }

    layers.forEach((item) => {
      let layer = wmsLayersRef.current[item.id]
      if (!layer) {
        const source = new ImageWMS({
          url: item.wmsUrl ?? geoserverUrl,
          params: {
            LAYERS: item.layer,
            VERSION: '1.1.1',
            ...(item.sldBody ? { SLD_BODY: item.sldBody } : {}),
            ...(item.style ? { STYLES: item.style } : {}),
          },
          ratio: 1,
          serverType: 'geoserver',
          crossOrigin: 'anonymous',
          // a dropped / timed-out request is retried twice before the red "failed to load" banner is shown (lib/imageRetry.js)
          imageLoadFunction: retryingImageLoader,
        })
        layer = new ImageLayer({
          source,
          zIndex: drawOrder(item.id), // fixed stacking (see config/layerOrder.js), not "order of first creation"
          visible: Boolean(visibleLayers[item.id]),
          className: item.id.includes('lulc')
            ? 'lulc-background-layer'
            : item.id === 'vrindavan-layout'
              ? 'planning-layout-background-layer'
              : undefined,
        })
        layer.set('layerId', item.id)
        wmsLayersRef.current[item.id] = layer
        map.addLayer(layer)
        source.on('imageloaderror', () => {
          setFailedLayers((current) => ({ ...current, [item.id]: item.name }))
        })
        source.on('imageloadend', () => {
          setFailedLayers((current) => {
            if (!current[item.id]) return current
            const next = { ...current }
            delete next[item.id]
            return next
          })
        })
      }
      layer.setVisible(Boolean(visibleLayers[item.id]))
      // Keep configured STYLES/SLD_BODY while updating only the active filter.
      const source = layer.getSource()
      const current = source.getParams()
      const wantedFilter = layerFilters?.[item.id] ?? '' // scheme / sector selection (see App.jsx); '' = no filter
      if ((current.CQL_FILTER ?? '') !== wantedFilter) {
        const params = { ...current }
        if (wantedFilter) params.CQL_FILTER = wantedFilter
        else delete params.CQL_FILTER
        source.updateParams(params)
      }
      const supportsTransparency = hasOpacitySlider(item.id)
      const transparency = supportsTransparency ? layerTransparency[item.id] ?? 0 : 0
      layer.setOpacity(1 - transparency / 100)
    })
  }, [layers, visibleLayers, layerTransparency, layerFilters])

  useEffect(() => {
    if (!mapInstance) return undefined

    const updateZoomStyles = () => {
      const zoom = mapInstance.getView().getZoom() ?? 0
      onZoomChange(zoom)
      layers.forEach((item) => {
        if (!item.zoomStyle) return
        const layer = wmsLayersRef.current[item.id]
        if (!layer) return

        const style = layerStyleForZoom(item, zoom, propertyStatusEnabled)
        const source = layer.getSource()
        // Fired for every animation frame of a zoom: reload the image only when the style really changes.
        if ((source.getParams().STYLES ?? '') !== style) source.updateParams({ STYLES: style })
      })
    }

    updateZoomStyles()
    const resolutionKey = mapInstance.getView().on('change:resolution', updateZoomStyles)
    return () => unByKey(resolutionKey)
  }, [layers, mapInstance, onZoomChange, propertyStatusEnabled])

  useEffect(() => {
    const source = categoryHighlightSourceRef.current
    source?.clear()
    setSelectionError('')
    setSelectionLoading(false)
    if (!source || !mapInstance || !selectedLulcCategory) return undefined

    const selectedLayer =
      layers.find(({ layer }) => layer === selectedLulcCategory.layer) ??
      layers.find(({ id }) => id.includes('lulc'))
    if (!selectedLayer || !visibleLayers[selectedLayer.id]) return undefined

    const controller = new AbortController()
    async function loadCategoryFeatures() {
      try {
        const cqlFilter = buildChartHighlightFilter(
          selectedLulcCategory,
          layerFilters?.[selectedLayer.id],
        )
        const cacheKey = `${selectedLayer.layer}|${cqlFilter}`
        let data = highlightCacheRef.current.get(cacheKey)
        if (!data) {
          setSelectionLoading(true)
          data = await fetchCategoryGeometry(selectedLayer.layer, cqlFilter, controller.signal)
          highlightCacheRef.current.set(cacheKey, data)
        }
        const features = new GeoJSON().readFeatures(data, {
          dataProjection: 'EPSG:4326',
          featureProjection: mapInstance.getView().getProjection(),
        }).filter((feature) => feature.getGeometry())
        if (!features.length) {
          setSelectionError('No map features matched this chart category.')
          return
        }
        source.addFeatures(features)
        // The Vrindavan chart changes its categories at zoom 16: do not let the zoom-to-selection cross that level and
        // clear the selection it has just made.
        const zoomStyled = layers.some((item) => item.zoomStyle && item.layer === selectedLayer.layer)
        const zoomNow = mapInstance.getView().getZoom() ?? 0
        const maxZoom = zoomStyled ? (zoomNow >= 16 ? 19 : 15.9) : 17
        mapInstance.getView().fit(source.getExtent(), {
          padding: [70, 70, 70, 70],
          maxZoom,
          duration: 600,
        })
      } catch (error) {
        if (controller.signal.aborted) return
        setSelectionError(
          error instanceof Error ? error.message : 'Unable to highlight selected LULC features.',
        )
      } finally {
        if (!controller.signal.aborted) setSelectionLoading(false)
      }
    }

    loadCategoryFeatures()
    return () => {
      controller.abort()
      source.clear()
    }
  }, [city, layers, layerFilters, mapInstance, selectedLulcCategory, visibleLayers])

  // Zoom to a scheme / sector selection: try each target in turn (e.g. the sector boundary, then the plots) until one has a shape.
  useEffect(() => {
    if (!mapInstance || !focusRequest) return undefined
    const controller = new AbortController()
    async function zoomToSelection() {
      try {
        for (const { layer, cql } of focusRequest.targets) {
          const cacheKey = `${layer}|${cql}`
          let data = highlightCacheRef.current.get(cacheKey)
          if (!data) {
            data = await fetchCategoryGeometry(layer, cql, controller.signal)
            highlightCacheRef.current.set(cacheKey, data)
          }
          const extent = createEmpty()
          new GeoJSON()
            .readFeatures(data, { dataProjection: 'EPSG:4326', featureProjection: mapInstance.getView().getProjection() })
            .forEach((feature) => {
              const geometry = feature.getGeometry()
              if (geometry) extend(extent, geometry.getExtent())
            })
          if (!isEmpty(extent) && extent.every(Number.isFinite)) {
            mapInstance.getView().fit(extent, { padding: [60, 60, 60, 60], maxZoom: 17, duration: 600 })
            return
          }
        }
        if (focusRequest.reset) {
          const home = cityCenters[city] ?? cityCenters.katra
          mapInstance.getView().animate({ center: fromLonLat(home.center), zoom: home.zoom, duration: 600 })
        }
      } catch (error) {
        if (!controller.signal.aborted) console.warn('Could not zoom to the selection:', error)
      }
    }
    zoomToSelection()
    return () => controller.abort()
    // city is read only when a reset is requested; the request itself is what triggers this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest, mapInstance])

  const activeFailedLayers = layers
    .filter(({ id }) => visibleLayers[id] && failedLayers[id])
    .map(({ id }) => failedLayers[id])
    
  const legendZoom = mapInstance?.getView().getZoom() ?? 0
  const mapLegendItems = topFirst(layers)
    .filter(({ id }) =>
      visibleLayers[id] &&
      (hasMapLegend(id) || (dssSelection && id === 'vrindavan-layout')),
    )
    .map((item) => {
      const style = layerStyleForZoom(item, legendZoom, propertyStatusEnabled)
      // layers with several colours explain them in the legend picture itself
      const showStyleLabels = item.id === 'vrindavan-layout' || Boolean(item.sldBody)
      return {
        ...item,
        fullLegend: showStyleLabels,
        legendUrl: getLegendGraphicUrl(
          item.wmsUrl ?? geoserverUrl,
          item.layer,
          style,
          showStyleLabels ? 'forceLabels:on;forceTitles:on' : undefined,
          item.sldBody,
        ),
      }
    })
  const statusMessage = !geoserverUrl
    ? 'GeoServer is not configured. Add VITE_GEOSERVER_WMS_URL to .env.local, then restart Vite.'
    : activeFailedLayers.length
      ? `GeoServer did not return map images for: ${activeFailedLayers.join(', ')}. Check the WMS URL, published layer names, and that GeoServer is reachable.`
      : ''

  function closePopup() {
    identifyRequestRef.current += 1
    highlightSourceRef.current?.clear()
    setPopup(null)
  }

  return (
    <section
      className={`map-container${selectedLulcCategory ? ' map-container--selection-focus' : ''}`}
      aria-label="Interactive map"
    >
      <div className="map-container__canvas" ref={targetRef} />
      {mapLegendItems.length > 0 && (
        <div className="map-legend" aria-label="Map legend">
          <strong>Legend</strong>
          {mapLegendItems.map(({ id, name, legendUrl, fullLegend }) => (
            <div className={`map-legend__item${fullLegend ? ' map-legend__item--full' : ''}`} key={id}>
              <img src={legendUrl} alt={fullLegend ? `${name} symbology` : ''} aria-hidden={!fullLegend} />
              {!fullLegend && <span>{name}</span>}
            </div>
          ))}
        </div>
      )}
      <MapInfoControl map={mapInstance} />
      <MapPopup popup={popup} onClose={closePopup} />
      {statusMessage && (
        <div className="map-container__status" role="status">
          <strong>GeoServer connection</strong>
          <span>{statusMessage}</span>
        </div>
      )}
      {selectionLoading && (
        <div className="map-container__busy" role="status">
          <span className="map-container__spinner" aria-hidden="true" />
          Highlighting {selectedLulcCategory?.className ?? 'selection'} on the map…
        </div>
      )}
      {selectionError && (
        <div className="map-container__status" role="alert">
          <strong>Unable to highlight selection</strong>
          <span>{selectionError}</span>
        </div>
      )}
      {basemap !== 'none' && (
        <span className="map-container__attribution">
          {basemap === 'osm' ? '© OpenStreetMap contributors' : 'Tiles © Esri'}
        </span>
      )}
    </section>
  )
}

export default MapContainer
