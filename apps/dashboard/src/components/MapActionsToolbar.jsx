import { useEffect, useRef, useState } from 'react'
import { jsPDF } from 'jspdf'
import Overlay from 'ol/Overlay.js'
import Draw from 'ol/interaction/Draw.js'
import { unByKey } from 'ol/Observable.js'
import { getArea, getLength } from 'ol/sphere.js'
import { squareMetersToHectares } from '../lib/areaUnits.js'
import Fill from 'ol/style/Fill.js'
import Stroke from 'ol/style/Stroke.js'
import Style from 'ol/style/Style.js'
import VectorLayer from 'ol/layer/Vector.js'
import VectorSource from 'ol/source/Vector.js'
import CadastralSearch from './CadastralSearch.jsx'
import LayoutSearch from './LayoutSearch.jsx'
import { API_BASE, WMS_URL } from '../lib/paths.js'

const geoserverWmsUrl =
  WMS_URL
const geoserverWfsUrl = geoserverWmsUrl.replace(/\/wms(?=\?|$)/i, '/wfs')

const apiBaseUrl = API_BASE

const cityNames = {
  lucknow: 'Vrindavan Yojana, Lucknow',
  katra: 'Katra, Pratapgarh',
  majhola: 'Majhola, Moradabad',
  hardoi: 'Hardoi',
  ayodhya: 'Ayodhya',
}

function formatMeasurement(geometry, mode) {
  if (mode === 'area') {
    const squareMeters = getArea(geometry)
    const hectares = squareMetersToHectares(squareMeters)
    return {
      primary: `${hectares.toLocaleString(undefined, { maximumFractionDigits: 4 })} ha`,
      secondary: `${squareMeters.toLocaleString(undefined, { maximumFractionDigits: 2 })} m²`,
    }
  }

  const length = getLength(geometry)
  return {
    primary: length >= 1000
      ? `${(length / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} km`
      : `${length.toLocaleString(undefined, { maximumFractionDigits: 1 })} m`,
    secondary: '',
  }
}

function getMeasurementLabel(value) {
  return value.secondary ? `${value.primary} (${value.secondary})` : value.primary
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function escapeCsv(value) {
  let text = value == null ? '' : String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text) && !Number.isFinite(Number(text))) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

async function fetchLulcFeatures(layer, signal) {
  const params = new URLSearchParams({
    service: 'WFS',
    version: '1.1.0',
    request: 'GetFeature',
    typeName: layer,
    outputFormat: 'application/json',
    propertyName: 'category,area_in_ha',
    maxFeatures: '100000',
  })
  const response = await fetch(`${geoserverWfsUrl}?${params}`, { signal })
  const body = await response.text()
  if (!response.ok) {
    throw new Error(`GeoServer returned HTTP ${response.status}.`)
  }

  const data = JSON.parse(body)
  if (!Array.isArray(data.features)) {
    throw new Error('GeoServer did not return LULC features.')
  }
  return data.features.map(({ properties = {} }) => ({
    category: String(properties.category ?? 'Unclassified').trim() || 'Unclassified',
    area: Number(properties.area_in_ha) || 0,
  }))
}

async function fetchLayoutSchemeAreas() {
  const response = await fetch(`${apiBaseUrl}/layout/chart-data`, {
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) {
    throw new Error(`Layout summary API returned HTTP ${response.status}.`)
  }

  const data = await response.json()
  if (!Array.isArray(data.items)) {
    throw new Error('Layout summary API did not return area totals.')
  }

  const areasByScheme = new Map()
  for (const { scheme, area_ha } of data.items) {
    const name = String(scheme ?? '').trim() || 'Unspecified'
    const key = name.toLowerCase()
    const existing = areasByScheme.get(key)
    const area = (existing?.area ?? 0) + Number(area_ha)
    if (!Number.isFinite(area)) {
      throw new Error('Layout summary API returned an invalid area.')
    }
    areasByScheme.set(key, { category: existing?.category ?? name, area })
  }

  return [...areasByScheme.values()].sort((a, b) => b.area - a.area)
}

async function createMapImage(map) {
  await new Promise((resolve, reject) => {
    let renderKey
    const timeout = window.setTimeout(() => {
      if (renderKey) unByKey(renderKey)
      reject(new Error('Map rendering timed out before export.'))
    }, 15000)

    renderKey = map.once('rendercomplete', () => {
      window.clearTimeout(timeout)
      resolve()
    })

    try {
      map.renderSync()
    } catch (error) {
      window.clearTimeout(timeout)
      unByKey(renderKey)
      reject(error)
    }
  })

  const pixelRatio = window.devicePixelRatio || 1
  const [width, height] = map.getSize() ?? []
  if (!width || !height) throw new Error('The map is not ready to export.')

  const exportCanvas = document.createElement('canvas')
  exportCanvas.width = Math.round(width * pixelRatio)
  exportCanvas.height = Math.round(height * pixelRatio)
  const context = exportCanvas.getContext('2d')
  if (!context) throw new Error('Unable to create a map image.')
  context.scale(pixelRatio, pixelRatio)

  const canvases = map.getViewport().querySelectorAll('.ol-layers canvas')
  canvases.forEach((canvas) => {
    if (!canvas.width || !canvas.height) return
    const opacity = canvas.parentNode?.style.opacity
    context.globalAlpha = opacity ? Number(opacity) : 1

    const transform = canvas.style.transform
    if (transform) {
      const matrix = new DOMMatrix(transform)
      context.setTransform(
        pixelRatio * matrix.a,
        pixelRatio * matrix.b,
        pixelRatio * matrix.c,
        pixelRatio * matrix.d,
        pixelRatio * matrix.e,
        pixelRatio * matrix.f,
      )
    } else {
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    }

    context.drawImage(canvas, 0, 0)
  })
  context.globalAlpha = 1
  context.setTransform(1, 0, 0, 1, 0, 0)

  return exportCanvas.toDataURL('image/png')
}

function createTablePdf({ analysis, items, totalRecords }) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true })
  const margin = 8
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const tableWidth = pageWidth - margin * 2
  const columnWidth = tableWidth / analysis.reportColumns.length
  const lineHeight = 2.5
  const tableTop = 22

  function drawHeader(pageNumber) {
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11)
    pdf.setTextColor(24, 59, 90)
    pdf.text(`DSS table records (${totalRecords}) — page ${pageNumber}`, margin, 11)
    pdf.setFontSize(5.5)
    const headerLines = analysis.reportColumns.map(({ label }) =>
      pdf.splitTextToSize(label, columnWidth - 2),
    )
    const headerHeight = Math.max(8, ...headerLines.map((lines) => lines.length * lineHeight + 2))
    pdf.setFillColor(232, 240, 246)
    pdf.setDrawColor(190, 204, 216)
    pdf.setTextColor(34, 65, 91)
    let x = margin
    headerLines.forEach((lines) => {
      pdf.rect(x, tableTop, columnWidth, headerHeight, 'FD')
      pdf.text(lines, x + 1, tableTop + 3)
      x += columnWidth
    })
    return tableTop + headerHeight
  }

  let pageNumber = 1
  let y = drawHeader(pageNumber)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(5.5)
  pdf.setTextColor(40, 50, 60)
  for (const item of items) {
    const cells = analysis.reportColumns.map(({ key }) => {
      const value = key.split('.').reduce((current, part) => current?.[part], item)
      return pdf.splitTextToSize(value == null ? '' : String(value), columnWidth - 2)
    })
    const rowHeight = Math.max(6, ...cells.map((lines) => lines.length * lineHeight + 2))
    if (y + rowHeight > pageHeight - margin) {
      pdf.addPage()
      pageNumber += 1
      y = drawHeader(pageNumber)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(5.5)
      pdf.setTextColor(40, 50, 60)
    }

    let x = margin
    cells.forEach((lines) => {
      pdf.setDrawColor(218, 225, 231)
      pdf.rect(x, y, columnWidth, rowHeight)
      pdf.text(lines, x + 1, y + 3)
      x += columnWidth
    })
    y += rowHeight
  }

  pdf.save(`layout-records-${new Date().toISOString().slice(0, 10)}.pdf`)
}

function MapActionsToolbar({
  map,
  city,
  lulcLayer,
  cadastralLayer,
  layoutLayer,
  dssMode = false,
  onDssToggle,
  dssTableExportEnabled = false,
  onDssTableExport,
  onSearchReset,
}) {
  const measurementSourceRef = useRef(null)
  const measurementOverlaysRef = useRef([])
  const drawInteractionRef = useRef(null)
  const measurementIdRef = useRef(0)
  const [measurementMode, setMeasurementMode] = useState(null)
  const [measurementMenuOpen, setMeasurementMenuOpen] = useState(false)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [measurements, setMeasurements] = useState([])
  const [exportError, setExportError] = useState('')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (!map) return undefined

    const source = new VectorSource()
    const layer = new VectorLayer({
      source,
      style: new Style({
        fill: new Fill({ color: 'rgba(30, 99, 152, 0.18)' }),
        stroke: new Stroke({ color: '#1e6398', width: 3, lineDash: [8, 5] }),
      }),
    })
    layer.setZIndex(2000)
    map.addLayer(layer)
    measurementSourceRef.current = source

    return () => {
      if (drawInteractionRef.current) {
        map.removeInteraction(drawInteractionRef.current)
        drawInteractionRef.current = null
      }
      measurementOverlaysRef.current.forEach((overlay) => map.removeOverlay(overlay))
      measurementOverlaysRef.current = []
      map.set('measurementMode', null)
      map.removeLayer(layer)
      measurementSourceRef.current = null
    }
  }, [map])

  useEffect(() => {
    if (!map || !measurementSourceRef.current) return undefined

    const previousDraw = drawInteractionRef.current
    if (previousDraw) {
      map.removeInteraction(previousDraw)
      drawInteractionRef.current = null
    }
    map.set('measurementMode', measurementMode)
    if (!measurementMode) return undefined

    const draw = new Draw({
      source: measurementSourceRef.current,
      type: measurementMode === 'area' ? 'Polygon' : 'LineString',
    })
    drawInteractionRef.current = draw

    const drawStartKey = draw.on('drawstart', (event) => {
      const measurementId = ++measurementIdRef.current
      const initialValue = measurementMode === 'area'
        ? { primary: '0 ha', secondary: '0 m²' }
        : { primary: '0 m', secondary: '' }
      setMeasurements((items) => [
        ...items,
        { id: measurementId, mode: measurementMode, value: initialValue },
      ])
      const geometry = event.feature.getGeometry()
      const endpointElement = document.createElement('div')
      const endpointOverlay = new Overlay({
        element: endpointElement,
        positioning: 'bottom-left',
        offset: [10, -10],
        stopEvent: false,
      })
      endpointElement.className = 'map-measurement-label'
      endpointElement.textContent = getMeasurementLabel(initialValue)
      map.addOverlay(endpointOverlay)
      measurementOverlaysRef.current.push(endpointOverlay)

      const geometryKey = geometry.on('change', (changeEvent) => {
        const changedGeometry = changeEvent.target
        const value = formatMeasurement(changedGeometry, measurementMode)
        setMeasurements((items) =>
          items.map((item) => (item.id === measurementId ? { ...item, value } : item)),
        )
        endpointOverlay.setPosition(changedGeometry.getLastCoordinate())
        endpointElement.textContent = getMeasurementLabel(value)
      })
      draw.once('drawend', (endEvent) => {
        unByKey(geometryKey)
        const finishedGeometry = endEvent.feature.getGeometry()
        let finalCoordinate = finishedGeometry.getLastCoordinate()
        if (measurementMode === 'area') {
          const ring = finishedGeometry.getCoordinates()[0]
          finalCoordinate = ring[ring.length - 2] ?? finalCoordinate
        }
        endpointOverlay.setPosition(finalCoordinate)
        const value = formatMeasurement(finishedGeometry, measurementMode)
        setMeasurements((items) =>
          items.map((item) => (item.id === measurementId ? { ...item, value } : item)),
        )
        endpointElement.textContent = getMeasurementLabel(value)
      })
    })
    map.addInteraction(draw)

    return () => {
      unByKey(drawStartKey)
      map.removeInteraction(draw)
      map.set('measurementMode', null)
      if (drawInteractionRef.current === draw) drawInteractionRef.current = null
    }
  }, [map, measurementMode])

  function startMeasurement(mode) {
    setExportError('')
    setMeasurementMenuOpen(true)
    setMeasurementMode((current) => (current === mode ? null : mode))
  }

  function clearMeasurements() {
    measurementSourceRef.current?.clear()
    measurementOverlaysRef.current.forEach((overlay) => map?.removeOverlay(overlay))
    measurementOverlaysRef.current = []
    setMeasurements([])
    setMeasurementMode(null)
  }

  const exportsLayout = layoutLayer === 'Planning:vrindavan_layout'
  const canExportData = exportsLayout || Boolean(lulcLayer) || (dssMode && dssTableExportEnabled && Boolean(onDssTableExport))

  async function handleExport(format) {
    if (
      !map ||
      exporting ||
      (format !== 'image' && !canExportData) ||
      (format === 'pdf' && !dssMode && !exportsLayout && !lulcLayer)
    ) return
    setExportError('')
    setExporting(true)
    try {
      const cityName = cityNames[city] ?? city
      const fileType = exportsLayout ? 'plot-layout' : lulcLayer ? 'land-use' : 'map'
      const filename = `${fileType}-${city}-${new Date().toISOString().slice(0, 10)}`

      if (format === 'image') {
        const mapImage = await createMapImage(map)
        const imageResponse = await fetch(mapImage)
        downloadFile(await imageResponse.blob(), `${filename}.png`)
        return
      }

      if ((format === 'csv' || format === 'pdf') && dssMode) {
        const { analysis, items, totalRecords } = await onDssTableExport()
        if (!Number.isSafeInteger(totalRecords) || totalRecords !== items.length) {
          throw new Error(`Export returned ${items.length} of ${totalRecords} filtered records.`)
        }
        if (format === 'pdf') {
          createTablePdf({ analysis, items, totalRecords })
          setExportError('')
          return
        }
        const columns = analysis.reportColumns
        const rows = [
          columns.map(({ label }) => label),
          ...items.map((record) => columns.map(({ key }) =>
            key.split('.').reduce((value, part) => value?.[part], record),
          )),
        ]
        const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')}`
        downloadFile(
          new Blob([csv], { type: 'text/csv;charset=utf-8' }),
          `layout-records-${city}-${new Date().toISOString().slice(0, 10)}.csv`,
        )
        setExportError('')
        return
      }

      const features = exportsLayout
        ? await fetchLayoutSchemeAreas()
        : await fetchLulcFeatures(lulcLayer, AbortSignal.timeout(30000))
      const categoryLabel = exportsLayout ? 'Scheme Name' : 'Category'

      if (format === 'csv') {
        const rows = [
          ['City', categoryLabel, 'Area (ha)'],
          ...features.map(({ category, area }) => [cityName, category, area]),
        ]
        const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')}`
        downloadFile(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`)
        return
      }

      const mapImage = await createMapImage(map)

      const categoryTotals = new Map()
      features.forEach(({ category, area }) => {
        categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + area)
      })
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      pdf.setFontSize(18)
      pdf.text('Land Acquisition Portal', 14, 16)
      pdf.setFontSize(11)
      pdf.text(`City: ${cityName}`, 14, 23)
      pdf.text(`Generated: ${new Date().toLocaleString()}`, 14, 29)
      const [mapWidth, mapHeight] = map.getSize()
      const imageRatio = mapWidth / mapHeight
      const boxWidth = 269
      const boxHeight = 155
      const imageWidth = Math.min(boxWidth, boxHeight * imageRatio)
      const imageHeight = imageWidth / imageRatio
      pdf.addImage(
        mapImage,
        'PNG',
        14 + (boxWidth - imageWidth) / 2,
        35 + (boxHeight - imageHeight) / 2,
        imageWidth,
        imageHeight,
        undefined,
        'FAST',
      )

      pdf.addPage()
      pdf.setFontSize(16)
      const summaryTitle = exportsLayout ? 'Area by Scheme Name (Full Layout)' : 'LULC summary'
      pdf.text(`${cityName} - ${summaryTitle}`, 14, 18)
      pdf.setFontSize(10)
      pdf.text(categoryLabel, 14, 28)
      pdf.text('Area (ha)', 190, 28)
      let y = 36
      for (const [category, area] of [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])) {
        if (y > 190) {
          pdf.addPage()
          y = 18
        }
        pdf.text(category.slice(0, 85), 14, y)
        pdf.text(area.toLocaleString(undefined, { maximumFractionDigits: 2 }), 190, y)
        y += 7
      }
      pdf.save(`${filename}.pdf`)
    } catch (error) {
      setExportError(
        error instanceof Error
          ? `Export failed: ${error.message}`
          : 'Unable to export map data.',
      )
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="map-actions">
      <div className="map-actions__dropdown map-actions__measurement">
        <button
          aria-controls="map-measurement-menu"
          aria-expanded={measurementMenuOpen}
          className="map-actions__button map-actions__dropdown-trigger map-actions__measurement-trigger"
          disabled={!map}
          onClick={() => setMeasurementMenuOpen((open) => !open)}
          type="button"
        >
          <span className="map-actions__measure-icon" aria-hidden="true">⌖</span>
          Measure
          <span className="map-actions__measure-chevron" aria-hidden="true">
            {measurementMenuOpen ? '▴' : '▾'}
          </span>
        </button>
        <div
          className="map-actions__dropdown-menu map-actions__measurement-menu"
          hidden={!measurementMenuOpen}
          id="map-measurement-menu"
        >
          <div className="map-actions__measurement-tools" role="group" aria-label="Measurement tools">
            <button
              className="map-actions__button"
              type="button"
              aria-pressed={measurementMode === 'length'}
              onClick={() => startMeasurement('length')}
            >
              <svg aria-hidden="true" className="map-actions__tool-icon" viewBox="0 0 16 16">
                <path d="M2 11.5 11.5 2 14 4.5 4.5 14 2 11.5Z" />
                <path d="m8 5 1.5 1.5M5.5 7.5 7 9M3 10l1.5 1.5" />
              </svg>
              Distance
            </button>
            <button
              className="map-actions__button"
              type="button"
              aria-pressed={measurementMode === 'area'}
              onClick={() => startMeasurement('area')}
            >
              <svg aria-hidden="true" className="map-actions__tool-icon" viewBox="0 0 16 16">
                <path d="M3 3h10v10H3z" />
                <path d="M6 6h4v4H6z" />
              </svg>
              Area
            </button>
            <button
              className="map-actions__button map-actions__button--quiet"
              type="button"
              disabled={!measurements.length}
              onClick={clearMeasurements}
            >
              Clear
            </button>
          </div>
          {measurements.length > 0 ? (
            <ul className="map-actions__measurement-results" aria-label="Measurement results">
              {measurements.map(({ id, mode, value }) => (
                <li className="map-actions__measurement-result" key={id}>
                  <span>{mode === 'area' ? 'Area' : 'Distance'}</span>
                  <strong>
                    {value.primary}
                    {value.secondary && <small>{value.secondary}</small>}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="map-actions__measurement-empty">Choose a tool, then draw on the map.</p>
          )}
        </div>
      </div>
      <div className="map-actions__dropdown map-actions__export">
        <button
          aria-controls="map-export-menu"
          aria-expanded={exportMenuOpen}
          className="map-actions__button map-actions__dropdown-trigger"
          type="button"
          onClick={() => setExportMenuOpen((open) => !open)}
        >
          <svg aria-hidden="true" className="map-actions__trigger-icon" viewBox="0 0 16 16">
            <path d="M8 2v8m-3-3 3 3 3-3M3 11v3h10v-3" />
          </svg>
          Export
          <span className="map-actions__measure-chevron" aria-hidden="true">
            {exportMenuOpen ? '▴' : '▾'}
          </span>
        </button>
        <div
          className="map-actions__dropdown-menu map-actions__export-menu"
          hidden={!exportMenuOpen}
          id="map-export-menu"
        >
          <div className="map-actions__dropdown-options" role="group" aria-label="Export map data">
            <button
              className="map-actions__button"
              type="button"
              disabled={!map || !canExportData || exporting || (dssMode && (!dssTableExportEnabled || !onDssTableExport))}
              onClick={() => {
                setExportMenuOpen(false)
                handleExport('pdf')
              }}
            >
              <svg aria-hidden="true" className="map-actions__tool-icon" viewBox="0 0 16 16">
                <path d="M4 1.5h5l3 3v10H4zM9 1.5v3h3M5.5 8h5M5.5 10.5h5" />
              </svg>
              PDF
            </button>
            <button
              className="map-actions__button"
              type="button"
              disabled={!map || !canExportData || exporting || (dssMode && (!dssTableExportEnabled || !onDssTableExport))}
              onClick={() => {
                setExportMenuOpen(false)
                handleExport('csv')
              }}
            >
              <svg aria-hidden="true" className="map-actions__tool-icon" viewBox="0 0 16 16">
                <path d="M2 3h12v10H2zM2 6.5h12M6 3v10M10 3v10" />
              </svg>
              CSV
            </button>
            <button
              className="map-actions__button"
              type="button"
              disabled={!map || exporting}
              onClick={() => {
                setExportMenuOpen(false)
                handleExport('image')
              }}
            >
              <svg aria-hidden="true" className="map-actions__tool-icon" viewBox="0 0 16 16">
                <path d="M2 2.5h12v11H2zM4 10l2.5-2.5 2 2L10 8l2 2.5M5 5.5h.01" />
              </svg>
              Map image
            </button>
          </div>
        </div>
      </div>
      <CadastralSearch
        key={city}
        map={map}
        city={city}
        layer={cadastralLayer}
        onReset={onSearchReset}
      />
      {layoutLayer && <LayoutSearch key={layoutLayer} map={map} layer={layoutLayer} onReset={onSearchReset} />}
      <button
        className="dss-analysis-button"
        type="button"
        aria-pressed={dssMode}
        onClick={onDssToggle}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d="M2 14h12M3.5 11V8m4 3V4m4 7V6" />
          <path d="m2 6 3-2 2 1 4-3 3 1" />
        </svg>
        DSS Analysis
      </button>
      {(exporting || exportError) && (
        <span className={exportError ? 'map-actions__status map-actions__status--error' : 'map-actions__status'} role="status">
          {exportError || 'Preparing export…'}
        </span>
      )}
    </div>
  )
}

export default MapActionsToolbar
