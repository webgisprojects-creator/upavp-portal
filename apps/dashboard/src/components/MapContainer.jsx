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
import CircleStyle from 'ol/style/Circle.js'
import Fill from 'ol/style/Fill.js'
import Stroke from 'ol/style/Stroke.js'
import Style from 'ol/style/Style.js'
import Icon from 'ol/style/Icon.js'
import Text from 'ol/style/Text.js'
import { AMENITY_LABEL_ZOOM, AMENITY_MIN_ZOOM, amenityIconSize, amenityIconUrl, amenityRows } from '../config/amenities.js'
import { BASEMAP_Z_INDEX, drawOrder, hasMapLegend, hasOpacitySlider, topFirst, NAMES_Z_INDEX } from '../config/layerOrder.js'
import { buildChartHighlightFilter } from '../lib/chartHighlightFilter.js'
import { opacityAtZoom } from '../config/zoomOpacity.js'

// the inspection remark of a plot the map server found under the click (its gid is in the properties or at the end of the feature id), or null
async function plotRemarkOf(feature) {
  const gid = feature.properties?.gid ?? String(feature.id ?? '').split('.').pop()
  if (!/^[0-9]+$/.test(String(gid))) return null
  try {
    const response = await fetch(`${API_BASE}/layout/plot-remark?gid=${gid}`, { signal: AbortSignal.timeout(8000) })
    return response.ok ? (await response.json()).remark ?? null : null
  } catch {
    return null
  }
}

// ENV value that sets the plots' fill strength for a zoom, steps of 0.02 so the image is not asked for again at every frame of a zoom
const plotFillEnv = (zoom) => `fo:${(Math.round(opacityAtZoom('plots', zoom) * 50) / 50).toFixed(2)}`
import { DOT_BELOW_ZOOM, dotRadius, dssFeatureStyle, dssThemeProperty, withOpacity } from '../lib/dssFeatureStyle.js'
import { dssRows, layerRows, masterplanRows } from '../lib/popupFields.js'
import MapLegend from './MapLegend.jsx'
import { ORTHOPHOTO, showsOrthophoto } from '../config/orthophoto.js'
import { missingPattern } from '../lib/missingPattern.js'
import { clickedLocation } from '../lib/streetView.js'
import { MISSING_LINE } from '../config/dssThemes.js'
import { fetchDssWithRetry } from '../lib/dssAnalysis.js'
import { getLegendGraphicUrl } from '../lib/legendGraphic.js'
import { layerStyleForZoom } from '../lib/layerStyleForZoom.js'
import { geometryStyle, labelRequest } from '../config/labelStyles.js'
import MapInfoControl from './MapInfoControl.jsx'
import SelectionChip from './SelectionChip.jsx'
import MapPopup from './MapPopup.jsx'
import { SIGN_IN_EXPIRED_EVENT, retryingImageLoader } from '../lib/imageRetry.js'
import 'ol/ol.css'
import { MATCH, ROAD_MATCH, SELECTION, matchWidth, washFor } from '../config/highlightStyles.js'
import { ROADS_LAYER_ID, roadHighlightParams } from '../config/roadHighlight.js'
import LayerOpacityControl from './LayerOpacityControl.jsx'
import { focusPlotLook, focusedStatus, statusPlotsUrl } from '../lib/statusFocus.js'
import { DSS_PLOTS_ID, dimmableLayers, opacityFactor } from '../lib/layerDimming.js'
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
        maxZoom: 18, // closer than this the service shows "Map data not yet available": enlarge the last real tiles instead
        crossOrigin: 'anonymous',
      }),
      zIndex: BASEMAP_Z_INDEX.imagery,
      visible: false,
    }),
    hybridImagery: new TileLayer({
      source: new XYZ({
        url: imageryUrl,
        attributions: 'Tiles &copy; Esri',
        maxZoom: 18, // closer than this the service shows "Map data not yet available": enlarge the last real tiles instead
        crossOrigin: 'anonymous',
      }),
      zIndex: BASEMAP_Z_INDEX.imagery,
      visible: true,
    }),
    orthophoto: new TileLayer({
      source: new XYZ({
        url: ORTHOPHOTO.url,
        minZoom: ORTHOPHOTO.minZoom,
        maxZoom: ORTHOPHOTO.maxZoom,
        crossOrigin: 'anonymous',
      }),
      extent: ORTHOPHOTO.extent, // no requests outside the imagery
      minZoom: ORTHOPHOTO.showFromZoom - 0.01,
      zIndex: BASEMAP_Z_INDEX.orthophoto,
      visible: true, // the portal opens on Hybrid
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
// The exact shapes of the plots (6 decimals) from the dashboard's own server; the map server's WFS rounds to 4 (about 10 m), which collapses small plots
async function fetchPlotShapes(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`The plot shapes could not be loaded (HTTP ${response.status}).`)
  const data = JSON.parse(await response.text())
  if (!Array.isArray(data.features)) throw new Error('The plot shapes could not be read.')
  return data
}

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

function MapContainer({
  basemap,
  placeNames,
  city,
  layers,
  visibleLayers,
  layerTransparency,
  customTransparency = {},
  focusLayers = [],
  onSelectionClear,
  quietNames = [],
  selectedLulcCategory,
  propertyStatusEnabled,
  onMapReady,
  onZoomChange,
  onSelectionLoadingChange,
  layerFilters,
  focusRequest,
  dssSelection,
  dssRowSelection,
  dssTheme = 'landUse',
  onDssThemeChange,
  dssCounts,
  statusBreakdown,
  roadPlotsActive = false,
  plotScope = null,
  layerDimming = {},
  amenities = null,
  amenitiesLegend = null,
  onLayerDimming,
  onLayerDimmingReset,
}) {
  const targetRef = useRef(null)
  const mapRef = useRef(null)
  const baseLayersRef = useRef(null)
  const wmsLayersRef = useRef({})
  const namesLayerRef = useRef(null)
  const highlightSourceRef = useRef(null)
  const categoryHighlightSourceRef = useRef(null)
  const roadPlotDotsSourceRef = useRef(null)
  const statusFocusSourceRef = useRef(null)
  const amenitiesSourceRef = useRef(null)
  const amenitiesLayerRef = useRef(null)
  const amenityFocusSourceRef = useRef(null)
  const [amenityFocus, setAmenityFocus] = useState('') // the kind picked in the legend: all of them are highlighted at once
  const statusFocusCountRef = useRef(0)
  // a click on a status of the chart while the map is coloured by status: only that status is shown, plots filled by property type (lib/statusFocus.js)
  const statusFocus = focusedStatus({ selection: selectedLulcCategory, statusColouring: propertyStatusEnabled, layer: layers.find(({ id }) => id === 'vrindavan-layout')?.layer })
  const roadPlotDotsCountRef = useRef(0)
  const layerConfigRef = useRef({ layers, visibleLayers, dssSelection, dssTheme })
  const identifyRequestRef = useRef(0)
  const dssRequestRef = useRef(null)
  const dssSourceRef = useRef(null)
  const dssLayerRef = useRef(null)
  const dssRowRequestRef = useRef(null)
  const [mapInstance, setMapInstance] = useState(null)
  const [failedLayers, setFailedLayers] = useState({})
  const [signInExpired, setSignInExpired] = useState(false)
  useEffect(() => {
    const expired = () => setSignInExpired(true)
    window.addEventListener(SIGN_IN_EXPIRED_EVENT, expired)
    return () => window.removeEventListener(SIGN_IN_EXPIRED_EVENT, expired)
  }, [])
  function retryMapImages() {
    setFailedLayers({})
    Object.values(wmsLayersRef.current).forEach((layer) => layer.getSource().refresh())
    namesLayerRef.current?.getSource().refresh()
  }
  const [selectionError, setSelectionError] = useState('')
  const [selectionLoading, setSelectionLoading] = useState(false)
  const initialCityRef = useRef(city) // the map opens on the remembered city (no flash of another city after a refresh)
  const highlightCacheRef = useRef(new Map()) // category geometry already downloaded: selecting it again is instant
  const [popup, setPopup] = useState(null)

  useEffect(() => {
    layerConfigRef.current = { layers, visibleLayers, dssSelection, dssTheme }
    dssLayerRef.current?.changed()
  }, [layers, visibleLayers, dssSelection, dssTheme])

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
        baseLayers.orthophoto,
        baseLayers.hybridLabels,
      ],
      view: new View({
        center: fromLonLat((cityCenters[initialCityRef.current] ?? cityCenters.katra).center),
        zoom: (cityCenters[initialCityRef.current] ?? cityCenters.katra).zoom,
        maxZoom: ORTHOPHOTO.maxZoom, // the imagery ends here: closer only blurs it
      }),
    })
    const highlightSource = new VectorSource()
    const highlightLayer = new VectorLayer({
      source: highlightSource,
      // what the person clicked: dark casing under a bright cyan line (config/highlightStyles.js)
      style: (feature) => [
        new Style({ stroke: new Stroke({ color: SELECTION.casing, width: 7 }) }),
        new Style({ fill: new Fill({ color: washFor(SELECTION.fill, feature.get('nature')) }), stroke: new Stroke({ color: SELECTION.stroke, width: 3.5 }) }),
      ],
    })
    highlightLayer.setZIndex(1000)
    map.addLayer(highlightLayer)

    const categoryHighlightSource = new VectorSource()
    const categoryHighlightLayer = new VectorLayer({
      source: categoryHighlightSource,
      className: 'lulc-selected-category-layer',
      // a thin edge when zoomed out (thousands of plots), a firm one close up
      style: (feature) => {
        const zoom = map.getView().getZoom() ?? 0
        return new Style({
          fill: new Fill({ color: washFor(MATCH.fill, feature.get('nature')) }),
          stroke: new Stroke({ color: MATCH.stroke, width: matchWidth(zoom) }),
        })
      },
    })
    categoryHighlightLayer.setZIndex(900)
    map.addLayer(categoryHighlightLayer)

    // (outside the Analysis) the plots on the chosen roads as dots when seen from far away
    const roadPlotDotsSource = new VectorSource()
    const roadPlotDotsLayer = new VectorLayer({
      source: roadPlotDotsSource,
      className: 'road-width-plot-dots-layer',
      style: (feature) => {
        if ((map.getView().getZoom() ?? 0) >= DOT_BELOW_ZOOM) return null // close up the map server's plots are readable
        const geometry = feature.getGeometry()
        const point = geometry.getType() === 'MultiPolygon' ? geometry.getInteriorPoints() : geometry.getInteriorPoint?.()
        return new Style({
          geometry: point,
          image: new CircleStyle({ radius: dotRadius(roadPlotDotsCountRef.current), fill: new Fill({ color: ROAD_MATCH.dot }), stroke: new Stroke({ color: '#ffffff', width: 1.5 }) }),
        })
      },
    })
    roadPlotDotsLayer.setZIndex(890)
    map.addLayer(roadPlotDotsLayer)

    // the plots of the status in focus (a click on Alloted, Vacant... in the chart), each filled by its property type
    const statusFocusSource = new VectorSource()
    const statusFocusLayer = new VectorLayer({
      source: statusFocusSource,
      className: 'status-focus-layer',
      style: (feature) => {
        const zoom = map.getView().getZoom() ?? 0
        const look = focusPlotLook({ propertyType: feature.get('property_t'), zoom, count: statusFocusCountRef.current, opacity: opacityAtZoom('plots', zoom) })
        const plot = new Style({ fill: new Fill({ color: withOpacity(look.color, look.fillOpacity) }), stroke: new Stroke({ color: '#1c1c1c', width: look.strokeWidth }) })
        if (!look.dot) return plot
        const geometry = feature.getGeometry()
        const point = geometry.getType() === 'MultiPolygon' ? geometry.getInteriorPoints() : geometry.getInteriorPoint?.()
        return [plot, new Style({ geometry: point, image: new CircleStyle({ radius: dotRadius(statusFocusCountRef.current), fill: new Fill({ color: look.color }), stroke: new Stroke({ color: '#ffffff', width: 2 }) }) })]
      },
    })
    statusFocusLayer.setZIndex(900)
    map.addLayer(statusFocusLayer)

    // the amenities (schools, banks, hospitals...): small round markers from zoom 16, the name beside them from 18.5; under the plot numbers and place names
    const amenitiesSource = new VectorSource()
    const amenitiesLayer = new VectorLayer({
      source: amenitiesSource,
      className: 'amenities-layer',
      minZoom: AMENITY_MIN_ZOOM - 0.01,
      declutter: true,
      visible: false,
      style: (feature) => {
        const zoom = map.getView().getZoom() ?? 0
        // the same picture and the same sizes as the map server's style (config/amenities.js): small far away, larger as you zoom in
        const marker = new Style({ image: new Icon({ src: amenityIconUrl(feature.get('category')), width: amenityIconSize(zoom), height: amenityIconSize(zoom) }) })
        if (zoom < AMENITY_LABEL_ZOOM || !feature.get('name')) return marker
        return [marker, new Style({ text: new Text({ text: String(feature.get('name')), font: '600 11px system-ui, sans-serif', offsetY: -(amenityIconSize(zoom) / 2 + 8), fill: new Fill({ color: '#1c2b36' }), stroke: new Stroke({ color: '#ffffff', width: 3 }) }) })]
      },
    })
    amenitiesLayer.setZIndex(860)
    map.addLayer(amenitiesLayer)
    // the kind picked in the legend: a bright ring, a larger icon and the name on every one of them, at any zoom
    const amenityFocusSource = new VectorSource()
    const amenityFocusLayer = new VectorLayer({
      source: amenityFocusSource,
      style: (feature) => {
        const size = Math.max(amenityIconSize(map.getView().getZoom() ?? 0), 18) + 8
        return [
          new Style({ image: new CircleStyle({ radius: size * 0.85, fill: new Fill({ color: 'rgba(255, 214, 0, 0.35)' }), stroke: new Stroke({ color: '#ff6f00', width: 3 }) }) }),
          new Style({ image: new Icon({ src: amenityIconUrl(feature.get('category')), width: size, height: size }), text: feature.get('name') ? new Text({ text: String(feature.get('name')), font: '700 12px system-ui, sans-serif', offsetY: -(size + 6), fill: new Fill({ color: '#1c2b36' }), stroke: new Stroke({ color: '#ffffff', width: 3 }) }) : undefined }),
        ]
      },
    })
    amenityFocusLayer.setZIndex(870)
    map.addLayer(amenityFocusLayer)
    amenityFocusSourceRef.current = amenityFocusSource
    amenitiesSourceRef.current = amenitiesSource
    amenitiesLayerRef.current = amenitiesLayer

    const dssSource = new VectorSource()
    const dssLayer = new VectorLayer({
      source: dssSource,
      visible: false,
      style: (feature) => {
        const { dssTheme: theme, dssSelection: selection } = layerConfigRef.current
        const look = dssFeatureStyle({
          theme,
          value: feature.get(dssThemeProperty(theme)),
          nature: feature.get('nature'),
          zoom: map.getView().getZoom() ?? 0,
          selectedCount: selection?.featureCount ?? 0,
          remarkCode: feature.get('field_remark_code'),
        })
        const fill = new Fill({ color: look.missing ? missingPattern(look.fillOpacity) : withOpacity(look.fillColor, look.fillOpacity) })
        const plot = new Style({ fill, stroke: new Stroke({ color: look.strokeColor, width: look.strokeWidth }) })
        if (!look.dot) return plot
        const geometry = feature.getGeometry()
        const point = geometry.getType() === 'MultiPolygon' ? geometry.getInteriorPoints() : geometry.getInteriorPoint?.()
        return [plot, new Style({
          geometry: point,
          image: new CircleStyle({ radius: look.dotRadius, fill: new Fill({ color: look.missing ? MISSING_LINE : look.fillColor }), stroke: new Stroke({ color: '#ffffff', width: 2 }) }),
        })]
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
    roadPlotDotsSourceRef.current = roadPlotDotsSource
    statusFocusSourceRef.current = statusFocusSource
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
      const focusFeature = map.forEachFeatureAtPixel(
        event.pixel,
        (feature) => feature,
        { layerFilter: (layer) => layer === statusFocusLayer, hitTolerance: 2 },
      )
      const location = clickedLocation(event.coordinate, map.getView().getProjection())
      setPopup({ loading: true, features: [], error: '' })
      const { layers: currentLayers, visibleLayers: currentVisibility, dssSelection: selection } = layerConfigRef.current
      const activeLayers = topFirst(currentLayers)
        .filter(({ id }) => currentVisibility[id])
        .map((item) => ({ ...item, mapLayer: wmsLayersRef.current[item.id] }))
        // in the status focus the layout layer is hidden (the exact shapes are drawn instead) but it still answers the click
        .filter(({ id, mapLayer }) => mapLayer?.getVisible() || (id === 'vrindavan-layout' && mapLayer && statusFocusSource.getFeatures().length > 0))

      // an amenity under the click (its marker is small: a few pixels of room)
      const amenityFeature = amenitiesLayer.getVisible() ? map.forEachFeatureAtPixel(event.pixel, (feature) => feature, { layerFilter: (layer) => layer === amenitiesLayer, hitTolerance: 6 }) : null

      async function readDssRecord() {
        if (!dssFeature || !selection) return null
        const response = await fetchDssWithRetry(`${apiBaseUrl}/dss/feature-details`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ analysisId: selection.analysisId, filters: selection.filters, gid: dssFeature.getId() }),
          signal: AbortSignal.timeout(30000),
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok || !result.properties) throw new Error(result.error || 'Unable to load the plot record.')
        return { layerName: 'Selected plot', rows: dssRows(result.properties) }
      }

      async function readLayer(item) {
        const source = item.mapLayer.getSource()
        const url = source.getFeatureInfoUrl(
          event.coordinate,
          map.getView().getResolution(),
          map.getView().getProjection(),
          { INFO_FORMAT: 'application/json', FEATURE_COUNT: 5 },
        )
        if (!url) return null
        const response = await fetch(url)
        if (!response.ok || !response.headers.get('content-type')?.includes('json')) {
          throw new Error(`${item.name}: the map server did not return details.`)
        }
        const data = await response.json()
        // the field team's inspection remark of each clicked plot (one small call; if it fails the plot still shows)
        const remarks = item.id === 'vrindavan-layout' ? await Promise.all((data.features ?? []).map(plotRemarkOf)) : []
        return {
          item,
          popupFeatures: (data.features ?? []).map((feature, index) => {
            const properties = feature.properties ?? {}
            if (item.id === 'vrindavan-layout') {
              const remark = remarks[index]
              return { layerName: item.name, properties: remark ? { ...properties, field_remark: remark.label, field_remark_text: remark.text, field_remark_points: remark.points } : properties }
            }
            const rows = item.id === 'vrindavan-masterplan-2031' ? masterplanRows(properties) : item.id === 'vrindavan-amenities' ? amenityRows(properties) : layerRows(item.id, properties)
            // only a road gets a Street View position: that is where imagery is taken from
            return { layerName: item.name, rows, location: item.id === 'vrindavan-roads' ? location : undefined }
          }),
          highlightFeatures: new GeoJSON().readFeatures(data, { featureProjection: map.getView().getProjection() }),
        }
      }

      // one failing layer must not hide the answers of the others
      const [record, ...answers] = await Promise.allSettled([readDssRecord(), ...activeLayers.map(readLayer)])
      if (identifyRequestRef.current !== requestId) return
      const plot = record.status === 'fulfilled' ? record.value : null
      const found = answers.filter(({ status, value }) => status === 'fulfilled' && value).map(({ value }) => value)
        // the plot is already described by its record: do not list it a second time
        .filter(({ item }) => !(plot && item.id === 'vrindavan-layout'))
      const features = [...(amenityFeature ? [{ layerName: 'Amenity', rows: amenityRows(amenityFeature.getProperties()) }] : []), ...(plot ? [plot] : []), ...found.flatMap(({ popupFeatures }) => popupFeatures)]
      const failed = [record, ...answers].find(({ status }) => status === 'rejected')
      if (dssFeature) highlightSource.addFeature(dssFeature.clone())
      else if (focusFeature) highlightSource.addFeature(focusFeature.clone()) // the exact shape, not the rounded one from the map server
      else highlightSource.addFeatures(found.filter(({ item }) => item.id === 'vrindavan-layout').flatMap(({ highlightFeatures }) => highlightFeatures))
      setPopup({ loading: false, features, error: !features.length && failed ? failed.reason?.message ?? 'Unable to read this location.' : '' })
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
      roadPlotDotsSourceRef.current = null
      statusFocusSourceRef.current = null
      amenitiesSourceRef.current = null
      amenitiesLayerRef.current = null
      dssSourceRef.current = null
      dssLayerRef.current = null
      dssRequestRef.current?.abort()
      dssRequestRef.current = null
      dssRowRequestRef.current?.abort()
      dssRowRequestRef.current = null
      wmsLayersRef.current = {}
      namesLayerRef.current = null // the next map gets its own names layer
    }
  }, [onMapReady])

  useEffect(() => {
    const map = mapRef.current
    const baseLayers = baseLayersRef.current
    if (!map || !baseLayers) return

    baseLayers.osm.setVisible(basemap === 'osm')
    baseLayers.satellite.setVisible(basemap === 'satellite')
    baseLayers.hybridImagery.setVisible(basemap === 'hybrid')
    baseLayers.orthophoto.setVisible(showsOrthophoto(basemap))
    baseLayers.hybridLabels.setVisible(showsOrthophoto(basemap) && Boolean(placeNames))
  }, [basemap, placeNames])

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
          maxZoom: 18,
          duration: 700,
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
            ...(item.style || geometryStyle(item.id, '') ? { STYLES: geometryStyle(item.id, item.style) } : {}),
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
      layer.setVisible(Boolean(visibleLayers[item.id]) && !(statusFocus && item.id === 'vrindavan-layout'))
      layer.setZIndex(drawOrder(item.id, focusLayers)) // the layer in focus comes to the front of its kind
      // keep the layer's style settings up to date (they change when the plots switch between filled and outline)
      const source = layer.getSource()
      const current = source.getParams()
      const wanted = { CQL_FILTER: layerFilters?.[item.id] ?? '', SLD_BODY: item.sldBody ?? '' } // '' = not used
      // a transparency the person set replaces the zoom ramp of the fill (ENV fo: 1 = solid); automatic keeps the ramp
      const setByViewer = hasOpacitySlider(item.id) && customTransparency[item.id] !== undefined
      wanted.ENV = setByViewer ? `fo:${(1 - customTransparency[item.id] / 100).toFixed(2)}` : item.id === 'vrindavan-layout' ? plotFillEnv(mapRef.current?.getView().getZoom() ?? 16) : ''
      if (!item.zoomStyle) wanted.STYLES = geometryStyle(item.id, item.style ?? '') // zoom-styled layers get STYLES from the effect below
      // the Roads layer, while a road width is chosen, is drawn stronger in place (config/roadHighlight.js): the same layer, not another one
      if (item.id === ROADS_LAYER_ID) Object.assign(wanted, roadHighlightParams({ cqlFilter: wanted.CQL_FILTER, setByViewer }))
      if (Object.entries(wanted).some(([key, value]) => (current[key] ?? '') !== value)) {
        const params = { ...current, ...wanted }
        for (const key of ['CQL_FILTER', 'SLD_BODY', 'ENV']) if (!params[key]) delete params[key]
        for (const key of ['CQL_FILTER', 'SLD_BODY', 'ENV']) if (!wanted[key]) source.getParams()[key] = undefined
        source.updateParams(params)
      }
      const supportsTransparency = hasOpacitySlider(item.id)
      const transparency = supportsTransparency ? layerTransparency[item.id] ?? 0 : 0
      // set by the viewer: applied to the fill itself, outlines stay solid; the dimming picked on the map (Analysis) comes on top, for the whole layer
      layer.setOpacity((setByViewer ? 1 : 1 - transparency / 100) * opacityFactor(layerDimming, item.id))
    })

    // The names of all visible layers: one picture above every layer's shapes (config/labelStyles.js)
    // the plot numbers of the status in focus only
    const labelFilters = statusFocus
      ? { ...layerFilters, 'vrindavan-layout': [layerFilters?.['vrindavan-layout'] && `(${layerFilters['vrindavan-layout']})`, `(${buildChartHighlightFilter(selectedLulcCategory)})`].filter(Boolean).join(' AND ') }
      : layerFilters
    const request = labelRequest(layers, visibleLayers, labelFilters, quietNames)
    let namesLayer = namesLayerRef.current
    if (!namesLayer) {
      namesLayer = new ImageLayer({
        source: new ImageWMS({
          url: geoserverUrl,
          params: { LAYERS: '', VERSION: '1.1.1' },
          ratio: 1,
          serverType: 'geoserver',
          crossOrigin: 'anonymous',
          imageLoadFunction: retryingImageLoader,
        }),
        zIndex: NAMES_Z_INDEX, // names are read last: above every shape, highlight, analysis colour and basemap place name
        visible: false,
        className: 'map-names-layer',
      })
      namesLayer.set('isNamesLayer', true)
      namesLayerRef.current = namesLayer
      map.addLayer(namesLayer)
    }
    namesLayer.setVisible(Boolean(request))
    if (request) {
      const source = namesLayer.getSource()
      const current = source.getParams()
      const same = ['LAYERS', 'STYLES', 'CQL_FILTER'].every((key) => (current[key] ?? '') === (request[key] ?? ''))
      if (!same) {
        const next = { ...current, ...request }
        if (!request.CQL_FILTER) { delete next.CQL_FILTER; source.getParams().CQL_FILTER = undefined }
        source.updateParams(next)
      }
    }
  }, [layers, visibleLayers, layerTransparency, customTransparency, layerDimming, layerFilters, focusLayers, quietNames, statusFocus, selectedLulcCategory])

  // the amenities: the markers follow the data and the switch
  useEffect(() => {
    const source = amenitiesSourceRef.current
    const layer = amenitiesLayerRef.current
    if (!source || !layer || !mapInstance) return
    source.clear()
    if (amenities?.features?.length) {
      source.addFeatures(new GeoJSON().readFeatures(amenities, { dataProjection: 'EPSG:4326', featureProjection: mapInstance.getView().getProjection() }))
    }
    layer.setVisible(Boolean(amenities?.features?.length))
  }, [amenities, mapInstance])

  // legend click on a kind of amenity: show all of that kind at once and fit the map to them; click again to clear
  const amenityData = amenitiesLegend ?? amenities
  useEffect(() => {
    const source = amenityFocusSourceRef.current
    if (!source || !mapInstance) return
    source.clear()
    const features = amenityFocus ? (amenityData?.features ?? []).filter(({ properties }) => properties.category === amenityFocus) : []
    if (!features.length) return
    source.addFeatures(new GeoJSON().readFeatures({ type: 'FeatureCollection', features }, { dataProjection: 'EPSG:4326', featureProjection: mapInstance.getView().getProjection() }))
    const extent = source.getExtent()
    if (!isEmpty(extent)) mapInstance.getView().fit(extent, { padding: [90, 90, 90, 90], maxZoom: 17, duration: 400 })
  }, [amenityFocus, amenityData, mapInstance])
  useEffect(() => {
    if (amenityFocus && !(amenityData?.features ?? []).some(({ properties }) => properties.category === amenityFocus)) setAmenityFocus('')
  }, [amenityData, amenityFocus])

  useEffect(() => {
    if (!mapInstance) return undefined

    const updateZoomStyles = () => {
      const zoom = mapInstance.getView().getZoom() ?? 0
      onZoomChange(zoom)
      layers.forEach((item) => {
        if (!item.zoomStyle) return
        const layer = wmsLayersRef.current[item.id]
        if (!layer) return

        const style = geometryStyle(item.id, layerStyleForZoom(item, zoom, propertyStatusEnabled))
        const source = layer.getSource()
        // Fired for every animation frame of a zoom: reload the image only when the style really changes.
        if ((source.getParams().STYLES ?? '') !== style) source.updateParams({ STYLES: style })
        // the plots' fill strength follows the browser's ramp (config/zoomOpacity.js), unless the viewer moved the slider
        if (item.id === 'vrindavan-layout' && customTransparency['vrindavan-layout'] === undefined && (source.getParams().ENV ?? '') !== plotFillEnv(zoom)) source.updateParams({ ENV: plotFillEnv(zoom) })
      })
    }

    updateZoomStyles()
    const resolutionKey = mapInstance.getView().on('change:resolution', updateZoomStyles)
    return () => unByKey(resolutionKey)
  }, [layers, mapInstance, onZoomChange, propertyStatusEnabled, customTransparency])

  useEffect(() => {
    const source = categoryHighlightSourceRef.current
    source?.clear()
    setSelectionError('')
    setSelectionLoading(false)
    if (!source || !mapInstance || !selectedLulcCategory || statusFocus) return undefined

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
        const view = mapInstance.getView()
        const extent = source.getExtent()
        const fitZoom = view.getZoomForResolution(view.getResolutionForExtent(extent, mapInstance.getSize().map((n) => Math.max(n - 140, 50))))
        if (zoomStyled && zoomNow >= 16 && fitZoom < 16) {
          // the selection is spread over the whole scheme: staying at plot zoom keeps the highlight and the chart (zooming out
          // below 16 would switch the chart to schemes and clear the selection)
          const [cx, cy] = [(extent[0] + extent[2]) / 2, (extent[1] + extent[3]) / 2]
          view.animate({ center: [cx, cy], zoom: Math.max(zoomNow, 16), duration: 600 })
        } else {
          view.fit(extent, { padding: [70, 70, 70, 70], maxZoom, duration: 600 })
        }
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
  }, [city, layers, layerFilters, mapInstance, selectedLulcCategory, statusFocus, visibleLayers])

  // the Analysis plots (a layer of the dashboard, not of the map server) take the same dimming
  useEffect(() => {
    dssLayerRef.current?.setOpacity(opacityFactor(layerDimming, DSS_PLOTS_ID))
  }, [layerDimming, mapInstance])

  // The status in focus: its plots, with the property type of each, drawn by the dashboard in the colours of the chart rows. The map server's own
  // plots are hidden meanwhile (below), so nothing is drawn twice.
  const layoutPlotsVisible = Boolean(visibleLayers['vrindavan-layout'])
  const layoutScopeKey = JSON.stringify(plotScope)
  useEffect(() => {
    const source = statusFocusSourceRef.current
    source?.clear()
    statusFocusCountRef.current = 0
    if (!source || !mapInstance || !statusFocus || !layoutPlotsVisible) return undefined
    const controller = new AbortController()
    async function loadFocus() {
      setSelectionError('')
      setSelectionLoading(true)
      try {
        const url = statusPlotsUrl({ apiBase: API_BASE, status: statusFocus, scope: plotScope })
        let data = highlightCacheRef.current.get(url)
        if (!data) {
          data = await fetchPlotShapes(url, controller.signal)
          highlightCacheRef.current.set(url, data)
        }
        if (controller.signal.aborted) return
        const features = new GeoJSON().readFeatures(data, {
          dataProjection: 'EPSG:4326',
          featureProjection: mapInstance.getView().getProjection(),
        }).filter((feature) => feature.getGeometry())
        if (!features.length) {
          setSelectionError('No plots matched this status.')
          return
        }
        statusFocusCountRef.current = features.length
        source.addFeatures(features)
        mapInstance.getView().fit(source.getExtent(), { padding: [70, 70, 70, 70], maxZoom: 17, duration: 600 })
      } catch (error) {
        if (controller.signal.aborted) return
        setSelectionError(error instanceof Error ? error.message : 'Unable to show the plots of this status.')
      } finally {
        if (!controller.signal.aborted) setSelectionLoading(false)
      }
    }
    loadFocus()
    return () => {
      controller.abort()
      source.clear()
      statusFocusCountRef.current = 0
    }
  }, [layoutPlotsVisible, layoutScopeKey, mapInstance, statusFocus])

  // The plots on the chosen roads, as dots when the map is zoomed out (inside the Analysis the dashboard already draws them: dssFeatureStyle).
  useEffect(() => {
    const source = roadPlotDotsSourceRef.current
    source?.clear()
    roadPlotDotsCountRef.current = 0
    if (!source || !mapInstance || !roadPlotsActive || !plotScope?.roadWidth) return undefined
    const controller = new AbortController()
    async function loadPlots() {
      try {
        const url = statusPlotsUrl({ apiBase: API_BASE, scope: plotScope })
        let data = highlightCacheRef.current.get(url)
        if (!data) {
          data = await fetchPlotShapes(url, controller.signal)
          highlightCacheRef.current.set(url, data)
        }
        if (controller.signal.aborted) return
        const features = new GeoJSON().readFeatures(data, {
          dataProjection: 'EPSG:4326',
          featureProjection: mapInstance.getView().getProjection(),
        }).filter((feature) => feature.getGeometry())
        roadPlotDotsCountRef.current = features.length
        source.addFeatures(features)
      } catch {
        // without the dots the plots are still drawn by the map server
      }
    }
    loadPlots()
    return () => {
      controller.abort()
      source.clear()
    }
  }, [layoutScopeKey, mapInstance, roadPlotsActive])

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
  const plotLayer = layers.find(({ id }) => id === 'vrindavan-layout')
  // how solid the map draws the plots now (the viewer's slider, else the zoom ramp): the legend swatches are drawn the same
  const plotFillOpacity = plotLayer && customTransparency[plotLayer.id] !== undefined ? 1 - customTransparency[plotLayer.id] / 100 : opacityAtZoom('plots', legendZoom)
  const showMasterplan = Boolean(visibleLayers['vrindavan-masterplan-2031']) && layers.some(({ id }) => id === 'vrindavan-masterplan-2031')
  const mapLegendItems = topFirst(layers, focusLayers)
    // the masterplan and the DSS selection have their own readable legends; outline plots need none
    .filter(({ id, outline }) => visibleLayers[id] && hasMapLegend(id) && !outline && id !== 'vrindavan-masterplan-2031')
    .filter(({ id }) => id !== 'vrindavan-layout')
    .map((item) => {
      const style = layerStyleForZoom(item, legendZoom, propertyStatusEnabled) || (item.style ?? '')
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
    ? 'The map server address is not set for this installation.'
    : signInExpired
      ? 'Your sign-in has expired, so the map cannot load. Sign in again to continue.'
      : activeFailedLayers.length
        ? `The map server could not draw: ${activeFailedLayers.join(', ')}. This is usually brief: try again in a moment.`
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
      <SelectionChip selection={statusFocus ? null : selectedLulcCategory || null} onClear={onSelectionClear} /> {/* in focus, the chart's own button says it */}
      <MapLegend
        plots={plotLayer && !plotLayer.outline && visibleLayers[plotLayer.id]
          ? propertyStatusEnabled ? 'status' : legendZoom >= (plotLayer.zoomStyle?.threshold ?? Infinity) ? 'propertyType' : 'scheme'
          : null}
        items={mapLegendItems}
        showMasterplan={showMasterplan}
        statusBreakdown={statusBreakdown}
        statusFocus={statusFocus}
        plotOpacity={plotFillOpacity}
        dss={dssSelection ? { theme: dssTheme, onThemeChange: onDssThemeChange, counts: dssCounts } : null}
        amenities={amenityData}
        amenityFocus={amenityFocus}
        onAmenityFocus={(category) => setAmenityFocus((current) => (current === category ? '' : category))}
      />
      {dssSelection && (
        <LayerOpacityControl
          options={dimmableLayers({ layers, visibleLayers, dssActive: true })}
          dimming={layerDimming}
          onChange={onLayerDimming}
          onReset={onLayerDimmingReset}
        />
      )}
      <MapInfoControl map={mapInstance} />
      <MapPopup popup={popup} onClose={closePopup} />
      {statusMessage && (
        <div className="map-container__status" role="status">
          <strong>{signInExpired ? 'Signed out' : 'Map not loaded'}</strong>
          <span>{statusMessage}</span>
          {signInExpired
            ? <a className="map-container__status-action" href="/AwasVikas/">Sign in again</a>
            : geoserverUrl && <button type="button" className="map-container__status-action" onClick={retryMapImages}>Try again</button>}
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
