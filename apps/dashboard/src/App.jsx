import { ChevronLeft, ChevronRight, Layers, LayoutDashboard, Map as MapIcon, SlidersHorizontal } from 'lucide-react'
import { STATUS_STYLE_NAME } from './config/statusMapStyle.js'
import { PROPERTY_TYPE_LABEL } from './config/fieldNames.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { API_BASE } from './lib/paths.js'
import { AMENITIES_FROM_GEOSERVER, AMENITY_LAYER, amenityCounts, amenityCql } from './config/amenities.js'
import { LAYOUT_FIELDS } from './config/layoutFields.js'
import { autoTransparency, hasOpacitySlider, topFirst } from './config/layerOrder.js'
import { DEFAULT_VIEW, viewFocus, viewQuietNames, viewVisibility } from './config/mapViews.js'
import ViewMenu from './components/ViewMenu.jsx'
import { readInitialCity, rememberCity } from './lib/cityStore.js'
import { loadLayoutCatalog } from './lib/layoutCatalog.js'
import { layoutFilter, roadLayerWidthFilter, schemeBoundaryFilter, sectorBoundaryFilter } from './lib/vrindavan.js'
import BasemapSwitcher from './components/BasemapSwitcher.jsx'
import CityLayerPanel from './components/CityLayerPanel.jsx'
import {
  DssActiveFilters,
  DssExplorer,
  DssPropertyRecords,
  DssResults,
  DssSummary,
} from './components/DssAnalysis.jsx'
import { useDssAnalysis } from './lib/useDssAnalysis.js'
import Footer from './components/Footer.jsx'
import GroupHousing3D from './components/GroupHousing3D.jsx'
import Header from './components/Header.jsx'
import { DEFAULT_DSS_FILTERS } from './lib/dssAnalysis.js'
import LulcChart from './components/LulcChart.jsx'
import LanduseChart from './components/LanduseChart.jsx'
import MapContainer from './components/MapContainer.jsx'
import MapActionsToolbar from './components/MapActionsToolbar.jsx'
import '@fontsource/noto-sans-devanagari/devanagari-500.css'
import '@fontsource/noto-sans-devanagari/devanagari-700.css'
import './style/tokens.css'
import './App.css'
import './style/shell.css'

const cityLayers = {
  katra: [
    { id: 'katra-lulc', name: 'Land use / land cover', layer: 'Landuse_LULC:lulc_katra' },
    { id: 'katra-cadastral', name: 'Cadastral map', layer: 'Landuse_LULC:cadastral_katra' },
    
    { id: 'katra-scheme', name: 'Scheme boundary', layer: 'Landuse_LULC:scheme_boundary_katra' },
    { id: 'katra-village', name: 'Village boundary', layer: 'Landuse_LULC:village_boundary_katra' },
  ],
  majhola: [
      { id: 'majhola-lulc', name: 'Land use / land cover', layer: 'Landuse_LULC:lulc_majhole' },
    { id: 'majhola-cadastral', name: 'Cadastral map', layer: 'Landuse_LULC:cadastral_majhole' },
    { id: 'majhola-scheme', name: 'Majhola scheme boundary', layer: 'Landuse_LULC:scheme_boundary_majhole' },
    { id: 'majhola-village', name: 'Majhola village boundary', layer: 'Landuse_LULC:village_boundary_majhole' },
  ],
  hardoi: [
     { id: 'hardoi-lulc', name: 'Land use / land cover', layer: 'Landuse_LULC:lulc_hardoi' },
    { id: 'hardoi-cadastral', name: 'Cadastral map', layer: 'Landuse_LULC:cadastral_hardoi' },
    { id: 'hardoi-scheme', name: 'Hardoi scheme boundary', layer: 'Landuse_LULC:scheme_boundary_hardoi' },
    { id: 'hardoi-village', name: 'Village boundary', layer: 'Landuse_LULC:village_boundary_hardoi' },
  ],
  ayodhya: [
      { id: 'ayodhya-lulc', name: 'Land use / land cover', layer: 'Landuse_LULC:lulc_ayodhya' },
    { id: 'ayodhya-cadastral', name: 'Cadastral map', layer: 'Landuse_LULC:cadastral_ayodhya' },
    { id: 'ayodhya-scheme', name: 'Scheme boundary', layer: 'Landuse_LULC:scheme_boundary_ayodhya' },
    { id: 'ayodhya-village', name: 'Village boundary', layer: 'Landuse_LULC:village_boundary_ayodhya' },
  ],
  barabanki: [
    { id: 'barabanki-lulc', name: 'Land use / land cover', layer: 'Landuse_LULC:lulc_barabanki' },
    { id: 'barabanki-cadastral', name: 'Cadastral map', layer: 'Landuse_LULC:cadastral_barabanki' },
    { id: 'barabanki-scheme', name: 'Scheme boundary', layer: 'Landuse_LULC:scheme_boundary_barabanki' },
    { id: 'barabanki-village', name: 'Village boundary', layer: 'Landuse_LULC:village_boundary_barabanki' },
  ],
  sikandra: [
    { id: 'sikandra-lulc', name: 'Land use / land cover', layer: 'Landuse_LULC:lulc_sikandra' },
    { id: 'sikandra-cadastral', name: 'Cadastral map', layer: 'Landuse_LULC:cadastral_sikandra' },
    { id: 'sikandra-railway', name: 'Railway line', layer: 'Landuse_LULC:railway_line_sikandra' },
    { id: 'sikandra-scheme', name: 'Scheme boundary', layer: 'Landuse_LULC:scheme_boundary_sikandra' },
    { id: 'sikandra-village', name: 'Village boundary', layer: 'Landuse_LULC:village_boundary_sikandra' },
  ],
  unnao: [
    { id: 'unnao-lulc', name: 'Land use / land cover', layer: 'Landuse_LULC:lulc_unnao' },
    { id: 'unnao-cadastral', name: 'Cadastral map', layer: 'Landuse_LULC:cadastral_unnao' },
    { id: 'unnao-scheme', name: 'Scheme boundary', layer: 'Landuse_LULC:scheme_boundary_unnao' },
    { id: 'unnao-village', name: 'Village boundary', layer: 'Landuse_LULC:village_boundary_unnao' },
  ],
  // Lucknow / Vrindavan "Land Acquisition layers" (workspace Planning): the village cadastral (the 9,137 parcels of "vrindavan_cadastral"
  // table), the village boundary (5 filled village polygons - drawn at the bottom, under the plots) and the two statutory outlines
  // Dhara 28 / Dhara 32.
  lucknow: [
    {
      id: 'vrindavan-village-cadastral',
      name: 'Village Cadastral',
      layer: 'Planning:vrindavan_cadastral',
      defaultVisible: false,
    },
    {
      id: 'vrindavan-village-boundary',
      name: 'Village Boundary',
      layer: 'Planning:vrindavan_village_boundary',
    },
    { id: 'dhara-28', name: 'Dhara 28 Layer', layer: 'Planning:dhara28' },
    { id: 'dhara-32', name: 'Dhara 32 Layer', layer: 'Planning:dhara32' },
  ],
}

// Lucknow / Vrindavan "Planning & Development layers" (workspace Planning). `defaultVisible: false` = listed in the panel but
// switched on by the user (heavy or overlapping layers). The names are what the panel, legend and info popup show; GeoServer's own
// titles are just the table names.
const planningLayers = [
  {
    id: 'vrindavan-masterplan-2031',
    name: 'Masterplan 2031',
    layer: 'Planning:masterplan_2031_lucknow',
    defaultVisible: false,
  },
  {
    id: 'vrindavan-layout',
    name: 'Vrindavan Plot Layout',
    layer: 'Planning:vrindavan_layout',
    zoomStyle: {
      threshold: 16,
      style: '', // the layer's default style on the map server changes by itself at this zoom
      statusStyle: STATUS_STYLE_NAME, // config/statusMapStyle.js
    },
  },
  {
    id: 'vrindavan-landuse',
    name: 'Land use (As per Layout, all sectors)',
    layer: 'Planning:vrindavan_landuse',
    defaultVisible: false,
  },
  { id: 'vrindavan-roads', name: 'Roads', layer: 'Planning:vrindavan_roads' },
  { id: 'vrindavan-railway', name: 'Railway Line', layer: 'Planning:vrindavan_railway' },
  { id: 'vrindavan-scheme-boundary', name: 'Vrindavan Scheme Boundary', layer: 'Planning:vrindavan_scheme_boundary' },
  { id: 'vrindavan-sector-boundary', name: 'Vrindavan Sector Boundary', layer: 'Planning:sector_boundary' },
]

const planningDefaults = () =>
  planningLayers.map(({ id, defaultVisible }) => [id, defaultVisible !== false])

const defaultVisibility = (city) =>
  Object.fromEntries([
    ...cityLayers[city].map(({ id, defaultVisible }) => [id, defaultVisible !== false]),
    ...planningDefaults(),
  ])

// Cities whose plot layout can be narrowed by scheme (yojana) and sector. Lucknow has its own schema and its own layers; another city
// with several schemes adds its entry here (and its names to lib/vrindavan.js-style matching).
const LAYOUT_SCOPE_CITIES = ['lucknow']
const LAYOUT_LAYER = 'Planning:vrindavan_layout'
const SCHEME_BOUNDARY_LAYER = 'Planning:vrindavan_scheme_boundary'
const SECTOR_BOUNDARY_LAYER = 'Planning:sector_boundary'

function App() {
  const [basemap, setBasemapChoice] = useState('hybrid')
  // place names (Esri labels) on top of the imagery: on for Hybrid, off for Satellite, until the viewer decides otherwise
  const [mobileSheet, setMobileSheet] = useState('map') // on a phone: 'map' | 'left' | 'right'
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const [placeNamesChoice, setPlaceNamesChoice] = useState(null)
  const placeNames = placeNamesChoice ?? basemap === 'hybrid'
  const setBasemap = (id) => { setBasemapChoice(id); setPlaceNamesChoice(null) }
  const [city, setCity] = useState(() => readInitialCity(Object.keys(cityLayers))) // survives a refresh
  const [mapInstance, setMapInstance] = useState(null)
  const [statusBreakdown, setStatusBreakdown] = useState(null) // the status chart's list (with uses), shown again in the map legend
  const [zoomLevel, setZoomLevel] = useState(14.5)
  const previousZoomLevelRef = useRef(14.5)
  const zoomDependentChartRef = useRef(false) // true while the chart's categories change at zoom 16 (Vrindavan layout)
  const [selectedLulcCategory, setSelectedLulcCategory] = useState('')
  const [propertyStatusEnabled, setPropertyStatusEnabled] = useState(false)
  const [selectionLoading, setSelectionLoading] = useState(false)
  const [visibleLayers, setVisibleLayers] = useState(() => (city === 'lucknow' ? viewVisibility(DEFAULT_VIEW, Object.keys(defaultVisibility(city))) : defaultVisibility(city)))
  const [activeView, setActiveView] = useState(city === 'lucknow' ? DEFAULT_VIEW : 'custom')
  const [lastSwitchedOn, setLastSwitchedOn] = useState(null)
  // the amenities of the Yojana (schools, banks, hospitals...): one switch, on by default; small markers that only show when zoomed in
  const [amenities, setAmenities] = useState(null)
  const [amenitiesVisible, setAmenitiesVisible] = useState(true)
  const [amenityOff, setAmenityOff] = useState(() => new Set()) // the kinds switched off (all are on at first)
  const amenityKinds = useMemo(() => amenityCounts(amenities), [amenities])
  const amenitiesShown = amenitiesVisible && amenityKinds.some(({ category }) => !amenityOff.has(category))
  const shownAmenities = useMemo(() => (amenities ? { ...amenities, features: amenities.features.filter(({ properties }) => !amenityOff.has(properties.category)) } : null), [amenities, amenityOff])
  const amenityFilter = useMemo(() => amenityCql(amenityKinds.map(({ category }) => category), amenityOff), [amenityKinds, amenityOff])
  useEffect(() => {
    if (city !== 'lucknow') return undefined
    const controller = new AbortController()
    fetch(`${API_BASE}/layout/amenities`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((collection) => { if (collection?.features) setAmenities(collection) })
      .catch(() => {}) // without them the map is as before
    return () => controller.abort()
  }, [city])
  const quietNames = useMemo(() => viewQuietNames(activeView), [activeView])
  // the layer(s) that matter now are drawn in front of the others of their kind (config/layerOrder.js)
  const focusLayers = useMemo(() => (activeView === 'custom' ? (lastSwitchedOn ? [lastSwitchedOn] : []) : viewFocus(activeView)), [activeView, lastSwitchedOn])
  const [dssMode, setDssMode] = useState(false)
  const [selectedDssRecordId, setSelectedDssRecordId] = useState(null)
  const [dssTheme, setDssTheme] = useState('landUse')
  const dss = useDssAnalysis(city, dssMode)
  const activeDssSelection = dssMode && city === 'lucknow' ? dss.mapSelection : null
  const dssRowSelection = useMemo(() => (
    selectedDssRecordId != null && activeDssSelection
      ? { ...activeDssSelection, gid: selectedDssRecordId }
      : null
  ), [activeDssSelection, selectedDssRecordId])

  // ---- narrowing the plot layout by scheme (yojana) and sector -------------------------------------------------------------
  const hasLayoutScope = LAYOUT_SCOPE_CITIES.includes(city)
  const [layoutCatalog, setLayoutCatalog] = useState({ status: 'idle', catalog: null, error: '' })
  const [selectedSchemes, setSelectedSchemes] = useState(null) // null = every scheme is checked
  const [selectedSector, setSelectedSector] = useState(null) // null = all sectors
  const [roadWidth, setRoadWidth] = useState('') // '' = any road; '>=24' = plots on roads 24 m and above; '9..12' = 9 to under 12 m
  // the road width choice that is narrowing the map now: the Analysis filter while the Analysis is open, else the layer panel's
  const activeRoadWidth = (dssMode ? dss.filters?.sourceRoadWidth : roadWidth) || ''
  const roadsFilter = city === 'lucknow' ? roadLayerWidthFilter(activeRoadWidth) : ''
  const [focusRequest, setFocusRequest] = useState(null)
  const catalog = layoutCatalog.catalog
  const allSchemeKeys = useMemo(() => catalog?.schemes.map(({ key }) => key) ?? [], [catalog])
  const activeSchemeKeys = selectedSchemes ?? allSchemeKeys

  useEffect(() => {
    rememberCity(city)
  }, [city])

  useEffect(() => {
    if (!hasLayoutScope) return undefined
    const controller = new AbortController()
    setLayoutCatalog({ status: 'loading', catalog: null, error: '' })
    loadLayoutCatalog(LAYOUT_LAYER, controller.signal)
      .then((loaded) => setLayoutCatalog({ status: 'ready', catalog: loaded, error: '' }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLayoutCatalog({ status: 'error', catalog: null, error: error instanceof Error ? error.message : 'Unable to load the schemes.' })
        }
      })
    return () => controller.abort()
  }, [hasLayoutScope])

  // CQL filters per map layer: the plots of the checked schemes / the chosen sector, and ONLY their boundaries.
  const layerFilters = useMemo(() => {
    // the roads layer shows only the roads of the chosen width (nothing is chosen: all roads)
    const roads = { ...(roadsFilter ? { 'vrindavan-roads': roadsFilter } : {}), ...(AMENITIES_FROM_GEOSERVER && amenityFilter ? { [AMENITY_LAYER.id]: amenityFilter } : {}) }
    if (!hasLayoutScope || !catalog) return roads
    const filters = {
      'vrindavan-layout': layoutFilter(activeSchemeKeys, selectedSector, catalog, roadWidth),
      'vrindavan-scheme-boundary': schemeBoundaryFilter(activeSchemeKeys, catalog),
      'vrindavan-sector-boundary': sectorBoundaryFilter(selectedSector),
    }
    return { ...Object.fromEntries(Object.entries(filters).filter(([, cql]) => cql)), ...roads }
  }, [hasLayoutScope, catalog, activeSchemeKeys, selectedSector, roadWidth, roadsFilter, amenityFilter])

  // The Roads layer is on in the background while the Analysis is open (not highlighted), and a chosen road width switches it on too
  // (then it shows only the roads of that width, stronger). When neither applies any more, the layer goes back to how it was: off again
  // only if it was switched on this way (a layer the viewer switched on himself stays on).
  const roadsWanted = city === 'lucknow' && (dssMode || Boolean(roadsFilter))
  // what the scheme, sector and road width choices of the layer panel leave: the chart reads it, and so does the map for the plots of a status
  const plotScope = useMemo(() => (catalog ? {
    schemeValues: selectedSchemes === null ? null : catalog.schemes
      .filter(({ key }) => activeSchemeKeys.includes(key)).flatMap(({ rawValues }) => rawValues),
    includeUnspecified: activeSchemeKeys.includes('unspecified'),
    roadWidth,
    sectorValues: selectedSector === null ? null :
      catalog.sectors.find(({ number }) => number === selectedSector)?.rawValues ?? [],
  } : null), [catalog, selectedSchemes, activeSchemeKeys, roadWidth, selectedSector])
  const visibleLayersRef = useRef(visibleLayers)
  visibleLayersRef.current = visibleLayers
  const roadsSwitchedOnByApp = useRef(false)
  useEffect(() => {
    if (roadsWanted) {
      if (!visibleLayersRef.current['vrindavan-roads']) {
        roadsSwitchedOnByApp.current = true
        setVisibleLayers((current) => ({ ...current, 'vrindavan-roads': true }))
      }
    } else if (roadsSwitchedOnByApp.current) {
      roadsSwitchedOnByApp.current = false
      setVisibleLayers((current) => ({ ...current, 'vrindavan-roads': false }))
    }
  }, [roadsWanted])
  // Zoom to what was just selected: the sector's boundary, else the checked schemes' boundaries, else (nothing has a boundary) the
  // plots themselves. Everything checked again = back to the city view.
  function focusOnScope(keys, sector) {
    if (!catalog) return
    const targets = []
    if (sector !== null) {
      targets.push(
        { layer: SECTOR_BOUNDARY_LAYER, cql: sectorBoundaryFilter(sector) },
        { layer: LAYOUT_LAYER, cql: layoutFilter(keys, sector, catalog) },
      )
    } else if (keys.length > 0 && keys.length < allSchemeKeys.length) {
      targets.push(
        { layer: SCHEME_BOUNDARY_LAYER, cql: schemeBoundaryFilter(keys, catalog) },
        { layer: LAYOUT_LAYER, cql: layoutFilter(keys, null, catalog) },
      )
    }
    const backToCity = sector === null && keys.length === allSchemeKeys.length
    if (targets.length || backToCity) setFocusRequest({ id: Date.now(), targets, reset: backToCity })
  }

  function setSchemeSelection(keys) {
    setSelectedSchemes(keys.length === allSchemeKeys.length ? null : keys)
    setSelectedLulcCategory(null)
    focusOnScope(keys, selectedSector)
  }

  function handleSchemeToggle(key) {
    const next = new Set(activeSchemeKeys)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setSchemeSelection([...next])
  }

  function handleSectorSelect(value) {
    const sector = value === '' ? null : Number(value)
    setSelectedSector(sector)
    setSelectedLulcCategory(null)
    focusOnScope(activeSchemeKeys, sector)
  }

  const layoutScope = hasLayoutScope
    ? {
        status: layoutCatalog.status,
        error: layoutCatalog.error,
        catalog,
        selectedKeys: activeSchemeKeys,
        sector: selectedSector,
        roadWidth,
        onRoadWidth: (value) => { setRoadWidth(value); setSelectedLulcCategory(null) },
        onToggleScheme: handleSchemeToggle,
        onAllSchemes: () => setSchemeSelection(allSchemeKeys),
        onNoSchemes: () => setSchemeSelection([]),
        onSelectSector: handleSectorSelect,
      }
    : null
  const [customTransparency, setCustomTransparency] = useState({}) // only what the viewer moved; the rest is automatic
  const [layerDimming, setLayerDimming] = useState({}) // layer id -> % dimmed, set on the map while the Analysis is open
  const layers = cityLayers[city]
  const activePlanningLayers = useMemo(() => (city === 'lucknow' ? (AMENITIES_FROM_GEOSERVER ? [...planningLayers, AMENITY_LAYER] : planningLayers) : []), [city])
  // Must keep the same identity between renders: the map re-syncs its WMS layers whenever this array changes,
  // and the zoom state below changes many times a second while the user zooms.
  // one filled layer at a time (config/layoutOutline.js): under the Masterplan or a DSS analysis the plots become outlines
  const outlinePlots = dssMode || Boolean(visibleLayers['vrindavan-masterplan-2031'])
  // starting transparency from what is switched on (plots drawn as outlines are not a filled layer)
  const layerTransparency = useMemo(() => {
    const filled = [...layers, ...activePlanningLayers]
      .map(({ id }) => id)
      .filter((id) => visibleLayers[id] && hasOpacitySlider(id) && !(outlinePlots && id === 'vrindavan-layout'))
    return { ...autoTransparency(filled), ...customTransparency }
  }, [layers, activePlanningLayers, visibleLayers, outlinePlots, customTransparency])
  const mapLayers = useMemo(() => [...layers, ...activePlanningLayers].map((item) =>
    outlinePlots && item.id === 'vrindavan-layout'
      ? { ...item, zoomStyle: undefined, style: 'Planning:vrindavan_layout_outline', outline: true }
      : item), [layers, activePlanningLayers, outlinePlots])
  // the panel lists layers in the same order they are drawn on the map, topmost first
  const panelLayers = useMemo(() => topFirst(layers), [layers])
  const panelPlanningLayers = useMemo(() => {
    const ordered = topFirst(activePlanningLayers).filter(({ id }) => id !== AMENITY_LAYER.id) // the amenities have their own card in the panel
    return [
      ...ordered.filter(({ id }) => id === 'vrindavan-masterplan-2031'),
      ...ordered.filter(({ id }) => id !== 'vrindavan-masterplan-2031'),
    ]
  }, [activePlanningLayers])
  const activeLayoutLayer = activePlanningLayers.find(
    ({ id }) => id === 'vrindavan-layout' && visibleLayers[id],
  )
  const selectedPlanningLayer = activeLayoutLayer
  const chartLayer = selectedPlanningLayer?.layer ??
    cityLayers[city].find(({ id }) => id.includes('lulc'))?.layer
  const isLayoutChart = Boolean(selectedPlanningLayer)
  zoomDependentChartRef.current = isLayoutChart
  const chartCategoryProperty = isLayoutChart
    ? propertyStatusEnabled
      ? LAYOUT_FIELDS.propertyStatus
      : zoomLevel >= 16
        ? LAYOUT_FIELDS.propertyType
        : 'scheme'
    : 'class'

  const handleMapZoomChange = useCallback((nextZoom) => {
    const crossedThreshold = (previousZoomLevelRef.current >= 16) !== (nextZoom >= 16)
    // The chart changes its categories at zoom 16 (scheme <-> property type), but a highlight the viewer asked for stays until the
    // viewer clears it: zooming out to see where the "Not recorded" plots are, or in to see one, must not make it vanish. A chip on
    // the map names what is highlighted and clears it.
    previousZoomLevelRef.current = nextZoom
    // The zoom value only matters on which side of 16 it is. Re-rendering the whole page for every animation
    // frame of a zoom made the map and the chart redo their work for nothing.
    if (crossedThreshold) setZoomLevel(nextZoom)
  }, [])

  function handleCityChange(nextCity) {
    setSelectedDssRecordId(null)
    setCity(nextCity)
    setSelectedLulcCategory('')
    setPropertyStatusEnabled(false)
    setSelectedSchemes(null)
    setSelectedSector(null)
    setRoadWidth('')
    setFocusRequest(null)
    setVisibleLayers(nextCity === 'lucknow' ? viewVisibility(DEFAULT_VIEW, Object.keys(defaultVisibility(nextCity))) : defaultVisibility(nextCity))
    setActiveView(nextCity === 'lucknow' ? DEFAULT_VIEW : 'custom')
  }

  function handleSearchReset() {
    setSelectedLulcCategory(null)
    setPropertyStatusEnabled(false)
    setSelectedSchemes(null)
    setSelectedSector(null)
    setRoadWidth('')
    setFocusRequest({ id: Date.now(), targets: [], reset: true })
  }

  function handleDssToggle() {
    if (dssMode) setSelectedDssRecordId(null)
    setDssMode(!dssMode)
  }

  function handleDssApply(filters) {
    setSelectedDssRecordId(null)
    if (filters.paymentStatus && filters.paymentStatus !== dss.filters.paymentStatus) setDssTheme('payment')
    dss.applyFilters(filters)
  }

  function handleDssReset() {
    setSelectedDssRecordId(null)
    dss.resetFilters()
  }

  function handleDssChartSelect(selection) {
    setSelectedDssRecordId(null)
    dss.selectChart(selection)
  }

  function handleDssPageChange(page) {
    setSelectedDssRecordId(null)
    dss.setPage(page)
  }

  function handleViewChange(viewId) {
    setVisibleLayers(viewVisibility(viewId, Object.keys(defaultVisibility(city))))
    setActiveView(viewId)
    setLastSwitchedOn(null)
    setPropertyStatusEnabled(false)
    setSelectedLulcCategory(null)
  }

  function handleLayerToggle(layerId) {
    setActiveView('custom')
    if (!visibleLayers[layerId]) setLastSwitchedOn(layerId)
    setVisibleLayers((current) => ({ ...current, [layerId]: !current[layerId] }))
    if (planningLayers.some(({ id }) => id === layerId)) {
      setSelectedLulcCategory(null)
      if (layerId === 'vrindavan-layout') {
        setPropertyStatusEnabled(false)
      }
    }
  }

  function handleLayerTransparencyChange(layerId, transparency) {
    setCustomTransparency((current) => ({ ...current, [layerId]: transparency }))
  }

  // the dimming of a layer picked on the map while the Analysis is open (components/LayerOpacityControl.jsx)
  function handleLayerDimmingChange(layerId, percent) {
    setLayerDimming((current) => ({ ...current, [layerId]: percent }))
  }

  function handleLayerDimmingReset(layerId) {
    setLayerDimming(({ [layerId]: _dropped, ...rest }) => rest)
  }

  function handleLayerTransparencyReset(layerId) {
    setCustomTransparency(({ [layerId]: _dropped, ...rest }) => rest)
  }

  function handleCategorySelect(category) {
    setSelectedLulcCategory((current) =>
      current?.className === category.className &&
      current?.subClassName === category.subClassName &&
      current?.categoryProperty === category.categoryProperty &&
      current?.layer === category.layer
        ? null
        : category,
    )
  }

  return (
    <div className="app-shell">
      <Header />
      <main className={`main-content${dssMode ? ' main-content--dss' : ''}`}>
        <div className="map-toolbar">
          <MapActionsToolbar
            map={mapInstance}
            city={city}
            dssMode={dssMode}
            onDssToggle={handleDssToggle}
            dssTableExportEnabled={city === 'lucknow' && dss.status === 'ready'}
            onDssTableExport={dss.exportTableRecords}
            onSearchReset={handleSearchReset}
            lulcLayer={cityLayers[city].find(({ id }) => id.includes('lulc'))?.layer}
            cadastralLayer={cityLayers[city].find(({ id }) => id.includes('cadastral'))?.layer}
            layoutLayer={activeLayoutLayer?.layer}
          />
          {city === 'lucknow' && <ViewMenu activeView={activeView} onViewChange={handleViewChange} />}
          <BasemapSwitcher selectedBasemap={basemap} onBasemapChange={setBasemap} placeNames={placeNames} onPlaceNamesChange={setPlaceNamesChoice} />
        </div>
        {dssMode && <DssSummary result={dss.result} status={dss.status} error={dss.error} />}
        {dssMode && <DssActiveFilters filters={dss.filters} onChange={handleDssApply} onClear={() => handleDssApply({ ...DEFAULT_DSS_FILTERS, analysisId: dss.filters.analysisId })} />}
        <div className={`map-workspace${dssMode ? ' dss-workspace' : ''}${leftOpen ? '' : ' panel-left-closed'}${rightOpen ? '' : ' panel-right-closed'} sheet-${mobileSheet}`}>
          {dssMode ? (
            <DssExplorer
              city={city}
              analyses={dss.analyses}
              status={dss.status}
              error={dss.error}
              filters={dss.filters}
              filterOptions={dss.filterOptions}
              filterOptionsLoading={dss.filterOptionsLoading}
              filterOptionsError={dss.filterOptionsError}
              onApply={handleDssApply}
              onDraftChange={dss.updateDraft}
              onReset={handleDssReset}
            />
          ) : (
            <CityLayerPanel
              amenities={city === 'lucknow' && amenities ? {
                kinds: amenityKinds,
                total: amenities.features.length,
                visible: amenitiesVisible,
                off: amenityOff,
                onToggle: () => setAmenitiesVisible((on) => !on),
                onKindToggle: (category) => setAmenityOff((current) => { const next = new Set(current); if (next.has(category)) next.delete(category); else next.add(category); return next }),
                onAll: () => setAmenityOff(new Set()),
                onNone: () => setAmenityOff(new Set(amenityKinds.map(({ category }) => category))),
              } : null}
              city={city}
              layers={panelLayers}
              planningLayers={panelPlanningLayers}
              visibleLayers={visibleLayers}
              propertyStatusEnabled={propertyStatusEnabled}
              onPropertyStatusToggle={() => {
                setPropertyStatusEnabled((enabled) => !enabled)
                setSelectedLulcCategory(null)
              }}
              onCityChange={handleCityChange}
              onLayerToggle={handleLayerToggle}
              layerTransparency={layerTransparency}
              customTransparency={customTransparency}
              zoom={zoomLevel}
              onLayerTransparencyChange={handleLayerTransparencyChange}
              onLayerTransparencyReset={handleLayerTransparencyReset}
              layoutScope={layoutScope}
            />
          )}
          <button
            type="button"
            className="panel-handle panel-handle--left"
            style={{ left: leftOpen ? 'var(--panel-left)' : 0 }}
            aria-label={leftOpen ? 'Hide the layers panel' : 'Show the layers panel'}
            aria-expanded={leftOpen}
            onClick={() => setLeftOpen((open) => !open)}
          >
            {leftOpen ? <ChevronLeft size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="panel-handle panel-handle--right"
            style={{ right: rightOpen ? 'var(--panel-right)' : 0 }}
            aria-label={rightOpen ? 'Hide the insights panel' : 'Show the insights panel'}
            aria-expanded={rightOpen}
            onClick={() => setRightOpen((open) => !open)}
          >
            {rightOpen ? <ChevronRight size={16} aria-hidden="true" /> : <ChevronLeft size={16} aria-hidden="true" />}
          </button>
          <MapContainer
            amenities={city === 'lucknow' && amenitiesShown && !AMENITIES_FROM_GEOSERVER ? shownAmenities : null}
            amenitiesLegend={city === 'lucknow' && amenitiesShown ? shownAmenities : null}
            basemap={basemap}
            placeNames={placeNames}
            city={city}
            layers={mapLayers}
            visibleLayers={AMENITIES_FROM_GEOSERVER ? { ...visibleLayers, [AMENITY_LAYER.id]: amenitiesShown } : visibleLayers}
            layerTransparency={layerTransparency}
            customTransparency={customTransparency}
            focusLayers={focusLayers}
            quietNames={quietNames}
            selectedLulcCategory={selectedLulcCategory}
            propertyStatusEnabled={propertyStatusEnabled}
            onMapReady={setMapInstance}
            onZoomChange={handleMapZoomChange}
            onSelectionClear={() => setSelectedLulcCategory(null)}
            onSelectionLoadingChange={setSelectionLoading}
            layerFilters={layerFilters}
            focusRequest={focusRequest}
            dssSelection={activeDssSelection}
            dssRowSelection={dssRowSelection}
            dssTheme={dssTheme}
            onDssThemeChange={setDssTheme}
            dssCounts={dssMode ? dss.result?.map?.themes : null}
            statusBreakdown={statusBreakdown}
            layerDimming={layerDimming}
            onLayerDimming={handleLayerDimmingChange}
            onLayerDimmingReset={handleLayerDimmingReset}
            plotScope={plotScope}
            roadPlotsActive={!dssMode && Boolean(roadWidth) && Boolean(visibleLayers['vrindavan-layout'])}
          />
          {dssMode ? (
            <DssResults
              result={dss.result}
              status={dss.status}
              error={dss.error}
              filters={dss.filters}
              onChartSelect={handleDssChartSelect}
            />
          ) : city === 'lucknow' && !isLayoutChart && visibleLayers['vrindavan-landuse'] ? (
            <LanduseChart />
          ) : city === 'lucknow' && !isLayoutChart ? (
            <aside className="lulc-chart lulc-chart--empty" aria-label="Chart">
              <h2>Charts follow a layer</h2>
              <p>The area chart and its highlight work on the Vrindavan Plot Layout. Switch it on to see plots by scheme, type or status.</p>
              <button type="button" className="lulc-chart__action" onClick={() => handleLayerToggle('vrindavan-layout')}>Show Vrindavan Plot Layout</button>
            </aside>
          ) : (
            <LulcChart
              city={city}
              layer={chartLayer}
              categoryProperty={chartCategoryProperty}
              chartTitle={
                isLayoutChart
                  ? propertyStatusEnabled
                    ? 'Layout by Property Status'
                    : zoomLevel >= 16
                      ? `Area by ${PROPERTY_TYPE_LABEL}`
                      : 'Area of Plots by Scheme Name'
                  : 'LULC by class'
              }
              selectedCategory={selectedLulcCategory}
              onCategorySelect={handleCategorySelect}
              highlightLoading={selectionLoading}
              onBreakdownChange={setStatusBreakdown}
              cqlFilter={isLayoutChart ? layerFilters['vrindavan-layout'] ?? '' : ''}
              layoutChartScope={isLayoutChart ? plotScope : null}
            />
          )}
        </div>
        <nav className="tab-bar" aria-label="Screens">
          {[
            ['map', 'Map', MapIcon],
            ['left', dssMode ? 'Filters' : 'Layers', dssMode ? SlidersHorizontal : Layers],
            ['right', dssMode ? 'Results' : 'Insights', LayoutDashboard],
          ].map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className="tab-bar__tab"
              aria-current={mobileSheet === id ? 'page' : undefined}
              onClick={() => setMobileSheet(id)}
            >
              <Icon size={22} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        {dssMode && (
          <DssPropertyRecords
            result={dss.result}
            status={dss.status}
            error={dss.error}
            city={city}
            onPageChange={handleDssPageChange}
            onRecordSelect={(record) => setSelectedDssRecordId(record.gisParcelId)}
            selectedId={selectedDssRecordId}
          />
        )}
      </main>
      <Footer />
      <GroupHousing3D />
    </div>
  )
}

export default App
