import { useState } from 'react'
import { MASTERPLAN_GROUPS } from '../config/masterplanClasses.js'
import { LANDUSE_CLASSES, LANDUSE_NOT_RECORDED } from '../config/landuseClasses.js'
import { NOTIFICATION_TINTS, VILLAGE_COLORS } from '../config/villageColors.js'
import { DSS_THEMES, MISSING_LINE, greenLegendClasses } from '../config/dssThemes.js'
import { LAND_USE_LABEL } from '../config/fieldNames.js'
import { OVERLAY_SYMBOLS } from '../config/overlaySymbols.js'
import { NO_SCHEME, SCHEME_CLASSES } from '../config/schemeColors.js'
import UseBreakdown from './UseBreakdown.jsx'
import { areaWithPlots } from '../lib/plotFigures.js'
import { withOpacity } from '../lib/dssFeatureStyle.js'
import { STATUS_MAP_STYLE } from '../config/statusMapStyle.js'
import { amrutColor, amrutSymbol, amrutPicture, AMRUT_STYLES } from '../config/amrutStyles.js'
import { amenityCounts, amenityIconUrl } from '../config/amenities.js'
import { AMRUT_LANDUSE_LEGEND } from '../config/amrutColors.js'
import { PUBLIC_LAND } from '../lib/layoutChart.js'
import { PUBLIC_LAND_COLOR } from '../config/plotUseColors.js'
import '../style/MapLegend.css'

// opacity: the plots are drawn with the dark outline and a see-through fill (the satellite shows through); a swatch given the opacity is drawn so
// ring: the status is the plot's OUTLINE on the map (status map 'use'): the swatch is an outline in the status colour, nothing inside
const Swatch = ({ color, missing, opacity, ring, image, dot }) => (
  dot ? (
    <span className="map-legend__swatch map-legend__swatch--dot" style={{ backgroundColor: color }} />
  ) : image ? (
    <img className="map-legend__swatch map-legend__swatch--picture" src={image} alt="" />
  ) : ring ? (
    <span className="map-legend__swatch map-legend__swatch--ring" style={{ borderColor: color }} />
  ) : (
    <span
      className={`map-legend__swatch${missing ? ' map-legend__swatch--missing' : ''}${opacity != null ? ' map-legend__swatch--plot' : ''}`}
      style={{ backgroundColor: opacity != null && !missing ? withOpacity(color, opacity) : color }}
    />
  )
)

const Row = ({ color, missing, label, count, opacity, ring, image, dot }) => (
  <div className="map-legend__row">
    <Swatch color={color} missing={missing} opacity={opacity} ring={ring} image={image} dot={dot} />
    <span>{label}</span>
    {count != null && <b>{count.toLocaleString('en-IN')}</b>}
  </div>
)

// a short stretch of the line exactly as the map draws it
function LineSwatch({ area, color, casing, width, dash }) {
  return (
    <svg className="map-legend__line" viewBox="0 0 28 14" aria-hidden="true">
      {area && <rect x="0.5" y="2" width="27" height="10" fill={area} stroke={casing} strokeWidth="1" />}
      {!area && casing && <line x1="0" y1="7" x2="28" y2="7" stroke={casing} strokeWidth={width + 2} />}
      <line x1="0" y1="7" x2="28" y2="7" stroke={color} strokeWidth={width} strokeDasharray={dash || undefined} />
    </svg>
  )
}

// what the plot colours mean in the style the map is using now
function PlotLegend({ mode, breakdown, opacity, focus = '' }) {
  // the status colouring shows, per status, the area and plots and what the plots are used for: the same list as the chart
  // the chart's names are Alloted / Vacant / Other status / Status not recorded; the legend's keys are below
  const byStatus = new Map((breakdown ?? []).map((item) => [item.name, item]))
  const STATUS_CHART_NAME = { vacant: 'Vacant', allotted: 'Alloted', other: 'Other status', unknown: 'Status not recorded' }
  const [title, themeClasses] = mode === 'scheme'
    ? ['Plots by scheme', [...SCHEME_CLASSES, { ...NO_SCHEME, key: 'none', missing: true }]]
    : [`Plots by ${DSS_THEMES[mode].label.charAt(0).toLowerCase()}${DSS_THEMES[mode].label.slice(1)}`, DSS_THEMES[mode].classes]
  // the statuses are listed in the order of the chart (largest first), so the two lists read the same; a status the chart does not have
  // (nothing of it in the chosen schemes) follows, in the colour list's order
  const chartOrder = (breakdown ?? []).map(({ name }) => name)
  const rank = (key) => { const at = chartOrder.indexOf(STATUS_CHART_NAME[key]); return at < 0 ? chartOrder.length : at }
  const ordered = mode === 'status' && chartOrder.length ? [...themeClasses].sort((a, b) => rank(a.key) - rank(b.key)) : themeClasses
  // a status in focus (a click on it in the chart): the legend explains only that status and its property types
  const classes = mode === 'status' && focus ? ordered.filter(({ key }) => STATUS_CHART_NAME[key] === focus) : ordered
  return (
    <section className="map-legend__section" aria-label={title}>
      <em>{title}</em>
      {mode === 'status' && focus && <p className="map-legend__focus">Only {focus} plots, filled by property type (As per PEMS)</p>}
      {classes.map(({ key, label, color, missing }) => {
        const item = mode === 'status' ? byStatus.get(STATUS_CHART_NAME[key]) : null
        return (
          <div key={key} className={item?.uses?.length ? 'map-legend__status' : undefined}>
            {mode === 'status' && STATUS_MAP_STYLE === 'use'
              ? <Row label={label} color={missing ? MISSING_LINE : color} ring />
              : <Row label={label} color={color} missing={missing} opacity={opacity} />}
            {item && (
              <div className="map-legend__figures">
                {areaWithPlots(item.area, item.count, 2)}
              </div>
            )}
            {item?.uses?.length > 0 && <UseBreakdown uses={item.uses} statusColor={focus ? null : missing ? MISSING_LINE : color} fillOpacity={opacity} />}
          </div>
        )
      })}
      {!focus && mode === 'scheme' && greenLegendClasses(mode).map(({ key, label, color }) => <Row key={key} label={`${label} (public land)`} color={color} opacity={opacity} />)}
      {mode === 'status' && !focus && byStatus.get(PUBLIC_LAND) && (
        <div className="map-legend__status">
          <Row label="Public land" color={PUBLIC_LAND_COLOR} opacity={opacity} />
          <div className="map-legend__figures">{areaWithPlots(byStatus.get(PUBLIC_LAND).area, byStatus.get(PUBLIC_LAND).count, 2)}</div>
          <UseBreakdown uses={byStatus.get(PUBLIC_LAND).uses} fillOpacity={opacity} />
        </div>
      )}
    </section>
  )
}

function DssLegend({ theme, onThemeChange, counts }) {
  const byKey = new Map((counts?.[theme] ?? []).map(({ key, count }) => [key, count]))
  const remarkPlots = (counts?.fieldRemark ?? []).find(({ key }) => key === 'remark')?.count ?? 0 // plots with a field remark in this selection
  const byGreen = new Map((counts?.propertyType ?? []).map(({ key, count }) => [key, count])) // the server counts public land by kind in this list
  return (
    <section className="map-legend__section" aria-label="Selected plots">
      <label className="map-legend__theme">
        Colour selected plots by
        <select value={theme} onChange={(event) => onThemeChange(event.target.value)}>
          {Object.entries(DSS_THEMES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {DSS_THEMES[theme].classes.filter(({ key }) => !counts || byKey.get(key) > 0).map(({ key, label, color, missing }) => (
        <Row key={key} label={label} color={color} missing={missing} count={counts ? byKey.get(key) : null} />
      ))}
      {remarkPlots > 0 && <Row label="Field inspection remark (outline)" color="#b71c1c" count={remarkPlots} ring />}
      {greenLegendClasses(theme).filter(({ key }) => !counts || byGreen.get(key) > 0).map(({ key, label, color }) => (
        <Row key={key} label={`${label} (public land)`} color={color} count={counts ? byGreen.get(key) : null} />
      ))}
    </section>
  )
}

// the sector land use drawn with the AMRUT symbols: the symbols in use, by class (config/amrutColors.js, from landuse-resolution.json)
function AmrutLanduseLegend() {
  return (
    <section className="map-legend__section" aria-label="Land use of the sectors">
      <em>{LAND_USE_LABEL} of the sectors</em>
      <p className="map-legend__focus">Symbols as in the AMRUT standard. The pattern is drawn on the map when you zoom in.</p>
      {AMRUT_LANDUSE_LEGEND.map(({ cls, color, rows }) => (
        <details key={cls} className="map-legend__group">
          <summary>
            <Swatch color={color} />
            <span>{cls}</span>
          </summary>
          {rows.map(({ label, code, color: rowColor }) => <Row key={label + code} label={label} color={rowColor} image={amrutPicture(code)} />)}
        </details>
      ))}
      <Row label={LANDUSE_NOT_RECORDED.label} color={LANDUSE_NOT_RECORDED.color} missing />
    </section>
  )
}

function LanduseLegend() {
  if (AMRUT_STYLES) return <AmrutLanduseLegend />
  const groups = [...new Set(LANDUSE_CLASSES.map(({ group }) => group))]
  return (
    <section className="map-legend__section" aria-label="Land use of the sectors">
      <em>{LAND_USE_LABEL} of the sectors</em>
      {groups.map((group) => (
        <details key={group} className="map-legend__group">
          <summary>
            <Swatch color={(({ value, color }) => amrutColor('landuse', value, color))(LANDUSE_CLASSES.find((item) => item.group === group))} />
            <span>{group}</span>
          </summary>
          {LANDUSE_CLASSES.filter((item) => item.group === group).map(({ value, color }) => <Row key={value} label={value} color={amrutColor('landuse', value, color)} />)}
        </details>
      ))}
      <Row label={LANDUSE_NOT_RECORDED.label} color={LANDUSE_NOT_RECORDED.color} missing />
    </section>
  )
}

// the village cadastral: an outline colour per village, a tint for how the land stands in the acquisition
function CadastralLegend() {
  return (
    <section className="map-legend__section" aria-label="Village cadastral">
      <em>Village cadastral: outline colour = village</em>
      {[...VILLAGE_COLORS].sort((a, b) => a.village.localeCompare(b.village)).map(({ village, color }) => (
        <div className="map-legend__row" key={village}>
          <span className="map-legend__swatch map-legend__swatch--outline" style={{ borderColor: color }} />
          <span>{village}</span>
        </div>
      ))}
      {NOTIFICATION_TINTS.map(({ value, label, color }) => (
        <div className="map-legend__row" key={value}>
          <span className="map-legend__swatch" style={{ backgroundColor: color, opacity: 0.45 }} />
          <span>{label}</span>
        </div>
      ))}
    </section>
  )
}

function MasterplanLegend() {
  return (
    <section className="map-legend__section" aria-label="Masterplan 2031 land use">
      <em>Masterplan 2031: proposed land use</em>
      {amrutSymbol('Residential') && <p className="map-legend__focus">Symbols as in the AMRUT standard. The pattern is drawn on the map when you zoom in.</p>}
      {MASTERPLAN_GROUPS.map((group) => (
        <details key={group.id} className="map-legend__group">
          <summary>
            <Swatch color={amrutColor('masterplan', group.classes[0][0], group.classes[0][1])} image={amrutSymbol(group.classes[0][0])} />
            <span>{group.label}</span>
          </summary>
          {group.classes.map(([value, color, name]) => <Row key={value} label={name ?? value} color={amrutColor('masterplan', value, color)} image={amrutSymbol(value)} />)}
        </details>
      ))}
    </section>
  )
}

// plots: which plot colouring is showing (null = none). items: the visible layers; Vrindavan lines are drawn here from
// config/overlaySymbols.js, other cities' layers use the picture the map server provides.
function AmenitiesLegend({ collection, focus = '', onFocus }) {
  const counts = amenityCounts(collection)
  if (!counts.length) return null
  return (
    <section className="map-legend__section" aria-label="Amenities">
      <em>Amenities</em>
      {counts.map(({ category, count }) => (
        <button type="button" className={`map-legend__row map-legend__row--button${focus === category ? ' map-legend__row--active' : ''}`} key={category} aria-pressed={focus === category} title={focus === category ? 'Click to clear the highlight' : `Highlight all ${category} on the map`} onClick={() => onFocus?.(category)}>
          <img className="map-legend__icon" src={amenityIconUrl(category)} alt="" width="18" height="18" />
          <span>{category}</span>
          <b>{count.toLocaleString('en-IN')}</b>
        </button>
      ))}
      {collection.features.some(({ properties }) => properties.source === 'OSM') && <p className="map-legend__focus">Some are from OpenStreetMap (© OpenStreetMap contributors).</p>}
    </section>
  )
}

function MapLegend({ plots, items, dss, showMasterplan, statusBreakdown, plotOpacity, statusFocus = '', amenities = null, amenityFocus = '', onAmenityFocus }) {
  const [open, setOpen] = useState(() => window.innerWidth > 1280)
  if (!plots && !items.length && !dss && !showMasterplan && !amenities) return null
  const showCadastral = items.some(({ id }) => id === 'vrindavan-village-cadastral')
  const lines = items.filter(({ id }) => OVERLAY_SYMBOLS[id] && id !== 'vrindavan-village-cadastral')
  const showLanduse = items.some(({ id }) => id === 'vrindavan-landuse')
  const pictures = items.filter(({ id }) => !OVERLAY_SYMBOLS[id] && id !== 'vrindavan-landuse')
  return (
    <div className={`map-legend${open ? '' : ' map-legend--closed'}`} aria-label="Map legend">
      <button className="map-legend__toggle" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <strong>Legend</strong>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <>
          {dss && <DssLegend {...dss} />}
          {plots && <PlotLegend mode={plots} breakdown={statusBreakdown} opacity={plotOpacity} focus={statusFocus} />}
          {showLanduse && <LanduseLegend />}
          {showCadastral && <CadastralLegend />}
          {showMasterplan && <MasterplanLegend />}
          {amenities && <AmenitiesLegend collection={amenities} focus={amenityFocus} onFocus={onAmenityFocus} />}
          {lines.length > 0 && (
            <section className="map-legend__section" aria-label="Boundaries and routes">
              <em>Boundaries and routes</em>
              {lines.map(({ id }) => (
                <div className="map-legend__row" key={id}>
                  <LineSwatch {...OVERLAY_SYMBOLS[id]} />
                  <span>{OVERLAY_SYMBOLS[id].label}</span>
                </div>
              ))}
            </section>
          )}
          {pictures.map(({ id, name, legendUrl }) => (
            <div className="map-legend__item" key={id}>
              <img src={legendUrl} alt="" aria-hidden="true" />
              <span>{name}</span>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

export default MapLegend
