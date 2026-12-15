import { useEffect, useState } from 'react'
import { squareMetersToHectares } from '../lib/areaUnits.js'
import { buildLayoutChartClasses, buildPublicLand, FROM_CATEGORY, PUBLIC_LAND, STATUS_NOT_RECORDED, WRONG_TYPE } from '../lib/layoutChart.js'
import { PUBLIC_LAND_COLOR } from '../config/plotUseColors.js'
import { ROAD_WIDTH_OPTIONS } from '../lib/vrindavan.js'
import { themeChartColor, MISSING_LINE } from '../config/dssThemes.js'
import { schemeColor } from '../config/schemeColors.js'
import { LULC_CLASS_COLORS, LULC_FALLBACK_COLORS } from '../config/lulcClasses.js'
import { schemeKey } from '../lib/vrindavan.js'
import GeoJSON from 'ol/format/GeoJSON.js'
import { getArea } from 'ol/sphere.js'
import { LAYOUT_FIELDS, findSchemeField, normalizeFieldName } from '../config/layoutFields.js'
import { focusedStatus } from '../lib/statusFocus.js'
import { API_BASE, WMS_URL } from '../lib/paths.js'
import { areaWithPlots, plotsLabel } from '../lib/plotFigures.js'
import UseBreakdown from './UseBreakdown.jsx'

const geoserverWmsUrl =
  WMS_URL
const geoserverWfsUrl = geoserverWmsUrl.replace(/\/wms(?=\?|$)/i, '/wfs')

// Finished chart data, kept for the session: going back to a city (or re-opening a layer) is instant instead of a new download.
const CHART_CACHE_TTL_MS = 10 * 60 * 1000
const chartCache = new Map()
const layoutSummaryCache = new Map()
const apiBaseUrl = API_BASE

const cityNames = {
  katra: 'Katra, Pratapgarh',
  majhola: 'Majhola, Moradabad',
  hardoi: 'Hardoi',
  ayodhya: 'Ayodhya',
  barabanki: 'Obaree, Barabanki',
  sikandra: 'Sikandra, Agra',
  unnao: 'Unnao',
  lucknow: 'Vrindavan Yojana, Lucknow',
}

const classColors = LULC_CLASS_COLORS
const fallbackColors = LULC_FALLBACK_COLORS

// what people read for the data's empty values (the values themselves are still used for filtering)
const shownName = (name) => (name === 'Null' || name === 'Unspecified' ? 'Not recorded' : name)

const NOT_RECORDED_HATCH = 'url(#status-not-recorded)'
const WRONG_TYPE_COLOR = '#00838f' // teal: not a green, not the purple of "Others"

function getClassColor(name, index, categoryProperty) {
  const normalizedName = name.trim().toLowerCase()
  if (categoryProperty === LAYOUT_FIELDS.propertyStatus) {
    if (name === STATUS_NOT_RECORDED) return NOT_RECORDED_HATCH // the map draws these plots hatched: so does the chart
    return name === PUBLIC_LAND ? PUBLIC_LAND_COLOR : themeChartColor('status', name === 'Other status' ? 'other' : name)
  }
  if (categoryProperty === LAYOUT_FIELDS.propertyType) return name === WRONG_TYPE ? WRONG_TYPE_COLOR : themeChartColor('propertyType', name.replace(FROM_CATEGORY, ''))
  if (categoryProperty === LAYOUT_FIELDS.scheme) return schemeColor(schemeKey(normalizedName === 'unspecified' ? '' : name))
  if (classColors[normalizedName]) return classColors[normalizedName]
  if (normalizedName.includes('canal')) return classColors.canal
  if (normalizedName.includes('water') || normalizedName.includes('drain')) return classColors.waterlogged
  return fallbackColors[index % fallbackColors.length]
}

// Donut geometry (viewBox 180 x 180). Every slice is its OWN wedge-shaped path, so a click or hover only ever reaches the slice
// under the pointer. (Before, each slice was a full-circle outline with a dash pattern: browsers hit-test the whole ring, so a click
// on almost any slice selected the first one.)
const DONUT_CENTER = 90
const DONUT_OUTER = 80
const DONUT_INNER = 56

function polar(radius, fraction) {
  const angle = fraction * 2 * Math.PI - Math.PI / 2 // 0 = 12 o clock, clockwise
  return [DONUT_CENTER + radius * Math.cos(angle), DONUT_CENTER + radius * Math.sin(angle)]
}

function slicePath(start, rawEnd) {
  const end = Math.min(rawEnd, start + 0.9999) // a full circle cannot be drawn as one arc
  const large = end - start > 0.5 ? 1 : 0
  const [x0, y0] = polar(DONUT_OUTER, start)
  const [x1, y1] = polar(DONUT_OUTER, end)
  const [x2, y2] = polar(DONUT_INNER, end)
  const [x3, y3] = polar(DONUT_INNER, start)
  return `M${x0} ${y0} A${DONUT_OUTER} ${DONUT_OUTER} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${DONUT_INNER} ${DONUT_INNER} 0 ${large} 0 ${x3} ${y3} Z`
}

function LulcChart({
  city,
  layer,
  categoryProperty = 'class',
  chartTitle = 'LULC by Class and Subclass',
  selectedCategory,
  onCategorySelect,
  highlightLoading = false,
  cqlFilter = '',
  layoutChartScope = null,
  onBreakdownChange,
}) {
  const [hovered, setHovered] = useState(null)
  const dataLabel = categoryProperty === 'class' ? 'LULC' : 'layout'
  const [chartState, setChartState] = useState({
    key: '',
    classes: [],
    categoryProperty: '',
    subclassProperty: '',
    publicLand: [],
    error: '',
  })
  const scopeKey = JSON.stringify(layoutChartScope)
  const requestKey = `${city}:${layer ?? ''}:${categoryProperty}:${cqlFilter}:${scopeKey}`

  useEffect(() => {
    if (!layer) return undefined

    const controller = new AbortController()
    async function loadClasses() {
      const cached = chartCache.get(requestKey)
      if (cached && Date.now() - cached.at < CHART_CACHE_TTL_MS) {
        setChartState(cached.state)
        return
      }
      try {
        if (layer === 'Planning:vrindavan_layout' && ['scheme', 'property_t', 'status'].includes(categoryProperty)) {
          let summary = layoutSummaryCache.get(layer)
          if (!summary || Date.now() - summary.at >= CHART_CACHE_TTL_MS) {
            const response = await fetch(`${apiBaseUrl}/layout/chart-data`, {
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
            })
            const text = await response.text()
            let data
            try { data = JSON.parse(text) } catch {
              throw new Error('Chart API returned an invalid response. Restart the backend with the chart-data route.')
            }
            if (!response.ok) throw new Error(data.error || `Chart API returned HTTP ${response.status}.`)
            if (!Array.isArray(data.items)) throw new Error('Chart API did not return area totals.')
            summary = { at: Date.now(), rows: data.items }
            layoutSummaryCache.set(layer, summary)
          }
          if (controller.signal.aborted) return
          const classes = buildLayoutChartClasses(summary.rows, categoryProperty, JSON.parse(scopeKey))
          const publicLand = categoryProperty === 'scheme' || categoryProperty === 'status' ? [] : buildPublicLand(summary.rows, JSON.parse(scopeKey))
          const nextState = { key: requestKey, classes, categoryProperty, subclassProperty: '', publicLand, error: '' }
          chartCache.set(requestKey, { at: Date.now(), state: nextState })
          setChartState(nextState)
          return
        }
        const schemaParams = new URLSearchParams({
          service: 'WFS',
          version: '1.1.0',
          request: 'DescribeFeatureType',
          typeName: layer,
        })
        const schemaResponse = await fetch(`${geoserverWfsUrl}?${schemaParams}`, {
          signal: controller.signal,
        })
        const schemaText = await schemaResponse.text()
        if (!schemaResponse.ok) {
          throw new Error(`GeoServer returned HTTP ${schemaResponse.status}.`)
        }

        const schemaDocument = new DOMParser().parseFromString(schemaText, 'text/xml')
        const schemaError = schemaDocument.querySelector('parsererror, ServiceException')
        if (schemaError) {
          throw new Error(
            schemaError.textContent?.trim() || 'GeoServer returned an invalid feature schema.',
          )
        }
        const schemaProperties = Array.from(schemaDocument.getElementsByTagName('*'))
          .filter((element) => element.localName === 'element')
          .map((element) => element.getAttribute('name'))
          .filter(Boolean)
        const normalizedPropertyName = normalizeFieldName
        const resolvedCategoryProperty =
          categoryProperty === 'scheme'
            ? findSchemeField(schemaProperties)
            : categoryProperty
        if (!resolvedCategoryProperty) {
          throw new Error('The selected layer has no scheme name field in its published schema.')
        }
        const areaProperty = schemaProperties.find((name) => {
          const normalizedName = normalizedPropertyName(name)
          return (
            normalizedName === 'areainha' ||
            normalizedName === 'areainhec' ||
            normalizedName === 'areahec' ||
            normalizedName === 'areahectare' ||
            normalizedName === 'areahectares' ||
            normalizedName === 'area_ha'
          )
        })
        const geometryProperty =
          Array.from(schemaDocument.getElementsByTagName('*')).find((element) => {
            if (element.localName !== 'element') return false
            const type = element.getAttribute('type') ?? ''
            return /GeometryPropertyType|Multi.*PropertyType|PolygonPropertyType/i.test(type)
          })?.getAttribute('name') ?? ''
        const subclassProperty =
          schemaProperties.find((name) => {
            const normalizedName = normalizedPropertyName(name)
            return (
              normalizedName.startsWith('subclass') ||
              normalizedName.startsWith('subcategory')
            )
          }) ?? ''
        // Areas come from an attribute column when the layer has one (LULC: area_in_ha) - then the geometry is not downloaded at
        // all (the Katra chart went from ~110 KB to a few KB). If that column is missing, empty or all zero (the Vrindavan
        // layout's area_sq_m is 0 for every plot) the geometry is fetched and measured instead.
        async function fetchChartData(withGeometry) {
          const params = new URLSearchParams({
            service: 'WFS',
            version: '1.1.0',
            request: 'GetFeature',
            typeName: layer,
            outputFormat: 'application/json',
            propertyName: [
              resolvedCategoryProperty,
              areaProperty,
              subclassProperty,
              withGeometry ? geometryProperty : '',
            ]
              .filter(Boolean)
              .join(','),
            srsName: 'EPSG:4326',
            maxFeatures: '100000',
            ...(cqlFilter ? { CQL_FILTER: cqlFilter } : {}), // only the checked schemes / the chosen sector
          })
          const response = await fetch(`${geoserverWfsUrl}?${params}`, {
            signal: controller.signal,
          })
          const responseText = await response.text()
          if (!response.ok) {
            throw new Error(`GeoServer returned HTTP ${response.status}.`)
          }
          const parsed = JSON.parse(responseText)
          if (!Array.isArray(parsed.features)) {
            throw new Error('GeoServer did not return LULC features.')
          }
          return parsed
        }
        const areasUsable = (collection) =>
          collection.features.length > 0 &&
          collection.features.every(({ properties }) => {
            const value = properties?.[areaProperty]
            return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
          }) &&
          collection.features.some(({ properties }) => Number(properties[areaProperty]) > 0)
        let data = await fetchChartData(!areaProperty)
        if (areaProperty && !areasUsable(data)) data = await fetchChartData(true)

        const features = new GeoJSON().readFeatures(data, {
          dataProjection: 'EPSG:4326',
          featureProjection: 'EPSG:3857',
        })
        const totals = new Map()
        features.forEach((feature) => {
          const properties = feature.getProperties()
          const propertyValue = properties[resolvedCategoryProperty]
          let landUseClass =
            propertyValue == null || String(propertyValue).trim() === ''
              ? categoryProperty === LAYOUT_FIELDS.propertyType
                ? 'Null'
                : categoryProperty === LAYOUT_FIELDS.propertyStatus
                  ? 'Other or unspecified'
                  : 'Unspecified'
              : String(propertyValue).trim()
          if (categoryProperty === LAYOUT_FIELDS.propertyStatus) {
            const normalizedStatus = landUseClass.toLowerCase()
            landUseClass =
              normalizedStatus === 'alloted'
                ? 'Alloted'
                : normalizedStatus === 'vacant'
                  ? 'Vacant'
                  : 'Other or unspecified'
          }
          const subclass = subclassProperty
            ? String(properties[subclassProperty] ?? '').trim() || 'Unspecified'
            : ''
          const areaValue = areaProperty ? properties[areaProperty] : null
          const area = Number(areaValue)
          const areaInHectares =
            areaValue != null && areaValue !== '' && Number.isFinite(area)
              ? area
              : feature.getGeometry()
                ? squareMetersToHectares(getArea(feature.getGeometry(), { projection: 'EPSG:3857' }))
                : 0
          const classTotals = totals.get(landUseClass) ?? { area: 0, subclasses: new Map() }
          classTotals.area += areaInHectares
          if (subclassProperty) {
            classTotals.subclasses.set(
              subclass,
              (classTotals.subclasses.get(subclass) ?? 0) + areaInHectares,
            )
          }
          totals.set(landUseClass, classTotals)
        })

        const chartData = [...totals.entries()]
          .map(([name, { area, subclasses }]) => ({
            name,
            area,
            subclasses: [...subclasses.entries()]
              .map(([subclassName, subclassArea]) => ({
                name: subclassName,
                area: subclassArea,
              }))
              .sort((a, b) => b.area - a.area),
          }))
          .sort((a, b) => b.area - a.area)

        const nextState = {
          key: requestKey,
          classes: chartData,
          categoryProperty: resolvedCategoryProperty,
          subclassProperty,
          error: '',
        }
        chartCache.set(requestKey, { at: Date.now(), state: nextState })
        setChartState(nextState)
      } catch (error) {
        if (controller.signal.aborted) return
        setChartState({
          key: requestKey,
          classes: [],
          categoryProperty: '',
          subclassProperty: '',
          error: error.name === 'TimeoutError' ? 'Chart API took longer than 30 seconds. Check the backend and database query.' : error instanceof Error ? error.message : 'Unable to load LULC statistics.',
        })
      }
    }

    loadClasses()
    return () => controller.abort()
  }, [categoryProperty, cqlFilter, layer, requestKey, scopeKey])

  const isCurrentData = chartState.key === requestKey
  const classes = isCurrentData ? chartState.classes : []
  const resolvedCategoryProperty = isCurrentData
    ? chartState.categoryProperty
    : categoryProperty
  const subclassProperty = isCurrentData ? chartState.subclassProperty : ''
  const loading = Boolean(layer) && !isCurrentData
  const error = !layer
    ? `No ${dataLabel} layer is configured for this city.`
    : isCurrentData
      ? chartState.error
      : ''
  const totalArea = classes.reduce((total, item) => total + item.area, 0)
  const totalPlots = classes.reduce((total, item) => total + (item.count ?? 0), 0)
  let cursor = 0
  const slices = classes.map(({ name, area, count }, index) => {
    const fraction = totalArea > 0 ? area / totalArea : 0
    const slice = {
      name,
      area,
      count,
      fraction,
      color: getClassColor(name, index, categoryProperty),
      start: cursor,
      end: cursor + fraction,
    }
    cursor += fraction
    return slice
  })
  const isSelected = (name) =>
    selectedCategory?.className === name &&
    selectedCategory?.categoryProperty === resolvedCategoryProperty &&
    selectedCategory?.layer === layer
  const selectClass = (name) =>
    onCategorySelect({ className: name, categoryProperty: resolvedCategoryProperty, layer })
  const activeName =
    hovered ?? (selectedCategory && isSelected(selectedCategory.className) ? selectedCategory.className : null)
  const focused = slices.find(({ name }) => name === activeName)
  const hasSelection = classes.some(({ name }) => isSelected(name))
  // a click on a status of this chart shows only its plots on the map, by property type (lib/statusFocus.js); this is the button that turns it off
  const focusName = focusedStatus({ selection: selectedCategory, statusColouring: categoryProperty === LAYOUT_FIELDS.propertyStatus, layer })
  // the map legend shows the same status and use list as this chart
  const breakdown = !loading && !error && categoryProperty === LAYOUT_FIELDS.propertyStatus && classes.length > 0 ? classes : null
  useEffect(() => {
    onBreakdownChange?.(breakdown)
    return () => onBreakdownChange?.(null)
  }, [breakdown, onBreakdownChange])

  return (
    <aside className="lulc-chart" aria-label={`${cityNames[city]} LULC chart`}>
      <div className="lulc-chart__header">
        <div>
          <h2>{chartTitle}</h2>
          <p>{dataLabel === 'layout' ? `Vrindavan Plot Layout · ${cityNames[city]}` : cityNames[city]}</p>
          {dataLabel === 'layout' && layoutChartScope?.roadWidth && (
            <p className="lulc-chart__filter">Only plots on roads: {ROAD_WIDTH_OPTIONS.find(({ value }) => value === layoutChartScope.roadWidth)?.label ?? layoutChartScope.roadWidth}</p>
          )}<hr></hr>
           <p>Select a category to highlight its area on the map.</p>
        </div>
      </div>

      {loading && (
        <p className="lulc-chart__message">
          Loading {dataLabel === 'layout' ? 'layout' : 'city LULC'} data…
        </p>
      )}
      {!loading && error && (
        <p className="lulc-chart__message lulc-chart__message--error" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && classes.length === 0 && (
        <p className="lulc-chart__message">
          No {dataLabel === 'layout' ? 'layout categories' : 'LULC classes'} found for this city.
        </p>
      )}
      {!loading && !error && classes.length > 0 && (
        <div className="lulc-chart__content">
          {highlightLoading && (
            <p className="lulc-chart__busy" role="status">
              <span className="lulc-chart__spinner" aria-hidden="true" />
              Highlighting on the map…
            </p>
          )}
          <div
            className="lulc-chart__donut"
            role="group"
            aria-label={`LULC areas by class, total ${totalArea.toLocaleString()} hectares${totalPlots ? `, ${plotsLabel(totalPlots)}` : ''}`}
          >
            <svg viewBox="0 0 180 180">
              <defs>
                <pattern id="status-not-recorded" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="6" height="6" fill="#ffffff" />
                  <line x1="0" y1="0" x2="0" y2="6" stroke={MISSING_LINE} strokeWidth="2.2" />
                </pattern>
              </defs>
              <circle
                className="lulc-chart__donut-track"
                cx={DONUT_CENTER}
                cy={DONUT_CENTER}
                r={(DONUT_OUTER + DONUT_INNER) / 2}
              />
              {slices.map(({ name, area, count, fraction, color, start, end }) => (
                <path
                  className={`lulc-chart__slice${isSelected(name) ? ' is-selected' : ''}${
                    hasSelection && !isSelected(name) ? ' is-dimmed' : ''
                  }${activeName === name ? ' is-active' : ''}`}
                  key={name}
                  d={slicePath(start, end)}
                  fill={color}
                  role="button"
                  tabIndex={0}
                  aria-label={`Highlight map by ${name}`}
                  aria-pressed={isSelected(name)}
                  onClick={() => selectClass(name)}
                  onMouseEnter={() => setHovered(name)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(name)}
                  onBlur={() => setHovered(null)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      selectClass(name)
                    }
                  }}
                >
                  <title>{`${shownName(name)}: ${areaWithPlots(area, count, 1)} (${(fraction * 100).toFixed(1)}%)`}</title>
                </path>
              ))}
            </svg>
            <div className="lulc-chart__donut-label" aria-live="polite">
              {focused ? (
                <>
                  <span className="lulc-chart__donut-name" title={shownName(focused.name)}>{shownName(focused.name)}</span>
                  <strong>{focused.area.toLocaleString(undefined, { maximumFractionDigits: 1 })}</strong>
                  <span>ha · {(focused.fraction * 100).toFixed(1)}%</span>
                  {plotsLabel(focused.count) && <span>{plotsLabel(focused.count)}</span>}
                </>
              ) : (
                <>
                  <strong>{totalArea.toLocaleString(undefined, { maximumFractionDigits: 1 })}</strong>
                  <span>hectares</span>
                  {plotsLabel(totalPlots) && <span>{plotsLabel(totalPlots)}</span>}
                </>
              )}
            </div>
          </div>

          {categoryProperty === LAYOUT_FIELDS.propertyStatus && classes.some(({ uses }) => uses?.length > 0) && (
            <p className="lulc-chart__subheading">As per PEMS (property_type)</p>
          )}
          {focusName && (
            <button
              type="button"
              className="lulc-chart__active-filter"
              aria-label={`Turn off the filter: only ${focusName} plots are shown on the map`}
              onClick={() => selectClass(focusName)}
            >
              <span>Showing only {focusName} plots on the map</span>
              <strong>Turn off ✕</strong>
            </button>
          )}
          <div className="lulc-chart__list">
            {classes.map(({ name, area, count, uses, subclasses }, index) => (
              <div className="lulc-chart__group" key={name}>
                <button
                  className={`lulc-chart__row${uses?.length ? ' lulc-chart__row--status' : ''}`}
                  type="button"
                  aria-label={`Highlight map by ${name}`}
                  aria-pressed={
                    selectedCategory?.className === name &&
                    !selectedCategory.subClassName &&
                    selectedCategory.categoryProperty === resolvedCategoryProperty &&
                    selectedCategory.layer === layer
                  }
                  onClick={() => selectClass(name)}
                  onMouseEnter={() => setHovered(name)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span
                    className={`lulc-chart__swatch${name.endsWith(FROM_CATEGORY) ? ' lulc-chart__swatch--inferred' : ''}${name === STATUS_NOT_RECORDED ? ' lulc-chart__swatch--hatch' : ''}`}
                    style={{
                      backgroundColor: getClassColor(name, index, categoryProperty),
                    }}
                    aria-hidden="true"
                  />
                  <span className="lulc-chart__category" title={shownName(name)}>{shownName(name)}</span>
                  <span className="lulc-chart__area">
                    {areaWithPlots(area, count, 2)}
                  </span>
                </button>
                {/* the types under a status show only once that status is clicked, so the list is not confusing */}
                <UseBreakdown uses={isSelected(name) ? uses : null} statusColor={name === PUBLIC_LAND ? null : name === STATUS_NOT_RECORDED ? MISSING_LINE : getClassColor(name, index, categoryProperty)} />
                {subclassProperty && selectedCategory?.className === name &&
                  subclasses.map(({ name: subclassName, area: subclassArea }) => (
                    <button
                      className="lulc-chart__row lulc-chart__row--subclass"
                      key={`${name}:${subclassName}`}
                      type="button"
                      aria-label={`Highlight map by ${name}, subclass ${subclassName}`}
                      aria-pressed={
                        selectedCategory?.className === name &&
                        selectedCategory.subClassName === subclassName &&
                        selectedCategory.categoryProperty === resolvedCategoryProperty &&
                        selectedCategory.layer === layer
                      }
                      onClick={() =>
                        onCategorySelect({
                          className: name,
                          categoryProperty: resolvedCategoryProperty,
                          layer,
                          subClassName: subclassName,
                          subClassProperty: subclassProperty,
                        })
                      }
                    >
                      <span
                        className="lulc-chart__swatch"
                        style={{
                          backgroundColor: getClassColor(name, index, categoryProperty),
                        }}
                        aria-hidden="true"
                      />
                      <span className="lulc-chart__category" title={subclassName}>
                        {subclassName}
                      </span>
                      <span className="lulc-chart__area">
                        {subclassArea.toLocaleString(undefined, { maximumFractionDigits: 2 })} ha
                      </span>
                    </button>
                  ))}
              </div>
            ))}
          </div>
          {categoryProperty === LAYOUT_FIELDS.propertyStatus && classes.some(({ uses }) => uses?.length > 0) && (
            <p className="lulc-chart__note">
              <strong>Small squares:</strong> the fill is the property type (As per PEMS: Residential, Non-residential), the ring is the status (Alloted, Vacant, Other).
            </p>
          )}
          {classes.some(({ name }) => name.endsWith(FROM_CATEGORY)) && (
            <p className="lulc-chart__note">
              <strong>"{FROM_CATEGORY.trim().slice(1, -1)}" (dashed outline)</strong> PEMS has no type for these plots, so we read the type from the plot's category, for example an E.W.S. house is Residential. It is our reading, not a PEMS record.
            </p>
          )}
          {classes.some(({ name }) => name === WRONG_TYPE) && (
            <p className="lulc-chart__note">
              <strong>{WRONG_TYPE}</strong> In the PEMS Property type column something that is not a type was typed (for example "Vacant" or a number like "5425"). We show these plots on their own and do not guess. They need correcting in PEMS.
            </p>
          )}
          {chartState.publicLand?.length > 0 && (
            <div className="lulc-chart__note">
              <strong>Public land: drawn on the map, not counted above (not a property)</strong>
              <ul className="lulc-chart__publicland">
                {chartState.publicLand.map(({ name, area, count }) => <li key={name}><span>{name}</span><span>{areaWithPlots(area, count, 1)}</span></li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </aside>
  )
}

export default LulcChart
