import { useEffect, useState } from 'react'
import { LANDUSE_CLASSES, LANDUSE_NOT_RECORDED } from '../config/landuseClasses.js'
import { API_BASE } from '../lib/paths.js'
import { amrutColor } from '../config/amrutStyles.js'

const colourOf = new Map(LANDUSE_CLASSES.map(({ value, color }) => [value, amrutColor('landuse', value, color)]))
const format = (hectares) => hectares.toLocaleString('en-IN', { maximumFractionDigits: hectares < 10 ? 2 : 1 })

// The chart of the Land use layer: how much land each use takes, largest first, same colours as the map.
function LanduseChart() {
  const [state, setState] = useState({ status: 'loading', items: [] })

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${API_BASE}/layout/landuse-chart`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .then((data) => setState({ status: 'ready', items: data.items ?? [] }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ status: 'error', items: [] }) })
    return () => controller.abort()
  }, [])

  const total = state.items.reduce((sum, { area_ha: area }) => sum + area, 0)
  const largest = Math.max(...state.items.map(({ area_ha: area }) => area), 0)

  return (
    <aside className="lulc-chart" aria-label="Land use chart">
      <div className="lulc-chart__header">
        <div>
          <h2>Area by Land Use (As per Layout)</h2>
          <p>Vrindavan Land Use · all sectors</p>
        </div>
      </div>
      {state.status === 'loading' && <p className="lulc-chart__message">Loading land use…</p>}
      {state.status === 'error' && <p className="lulc-chart__message lulc-chart__message--error" role="alert">The land use totals could not be loaded. Try again in a moment.</p>}
      {state.status === 'ready' && (
        <div className="lulc-chart__content">
          <p className="landuse-total"><strong>{format(total)} ha</strong> mapped in {state.items.reduce((sum, { block_count: n }) => sum + n, 0).toLocaleString('en-IN')} blocks</p>
          <ul className="landuse-bars">
            {state.items.map(({ landuse, area_ha: area, block_count: blocks }) => (
              <li key={landuse ?? 'none'}>
                <span className="landuse-bars__name">
                  <i style={{ background: landuse ? colourOf.get(landuse) ?? '#bdbdbd' : LANDUSE_NOT_RECORDED.color }} aria-hidden="true" />
                  {landuse ?? LANDUSE_NOT_RECORDED.label}
                </span>
                <span className="landuse-bars__value">{format(area)} ha · {total ? ((area / total) * 100).toFixed(1) : 0}%</span>
                <span className="landuse-bars__track" aria-hidden="true">
                  <b style={{ width: `${largest ? (area / largest) * 100 : 0}%`, background: landuse ? colourOf.get(landuse) ?? '#bdbdbd' : '#9aa5b1' }} />
                </span>
                <span className="landuse-bars__blocks">{blocks.toLocaleString('en-IN')} {blocks === 1 ? 'block' : 'blocks'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  )
}

export default LanduseChart
