import { amenityIconUrl } from '../config/amenities.js'
import { ROAD_WIDTH_OPTIONS } from '../lib/vrindavan.js'
import { opacityAtZoom } from '../config/zoomOpacity.js'
import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { drawOrder } from '../config/layerOrder.js'
import { LAYER_GROUPS, layerInfo } from '../config/layerInfo.js'
import LayerCard from './LayerCard.jsx'

const cities = [
  { id: 'ayodhya', label: 'Bazar Purak Scheme-1, Ayodhya' },
  { id: 'barabanki', label: 'Obaree Awas Vikas Scheme, Barabanki' },
  { id: 'hardoi', label: 'Circular Road Awas Vikas Scheme, Hardoi' },
  { id: 'katra', label: 'Katra Road Awas Vikas Scheme, Pratapgarh' },
  { id: 'lucknow', label: ' Vrindavan Yojana, Lucknow' },
  { id: 'majhola', label: 'Majhola Awas Vikas Scheme-4, Moradabad' },

  { id: 'sikandra', label: 'Sikandra Awas Vikas Scheme, Agra' },
  { id: 'unnao', label: 'Unnao Awas Vikas Scheme-3, Unnao' },
]

// Sub-checkboxes of the plot layout: one per scheme (yojana), plus a sector selector. A checked scheme shows its plots AND its boundary
// on the map; choosing a sector shows that sector's plots and boundary and zooms to it.
function LayoutScope({ scope }) {
  const { status, error, catalog, selectedKeys, sector, roadWidth = '', onRoadWidth, onToggleScheme, onAllSchemes, onNoSchemes, onSelectSector } = scope
  if (status === 'loading' || status === 'idle') {
    return <p className="layer-panel__scope-message">Loading schemes and sectors…</p>
  }
  if (status === 'error' || !catalog) {
    return <p className="layer-panel__scope-message layer-panel__scope-message--error">{error || 'Schemes could not be loaded.'}</p>
  }
  const checked = new Set(selectedKeys)
  return (
    <div className="layer-panel__scope" role="group" aria-label="Schemes and sectors of the plot layout">
      <div className="layer-panel__scope-head">
        <span>Yojana / scheme</span>
        <span>
          <button type="button" onClick={onAllSchemes}>All</button>
          <button type="button" onClick={onNoSchemes}>None</button>
        </span>
      </div>
      {catalog.schemes.map(({ key, label, count, boundary }) => (
        <label className="layer-panel__scope-row" key={key}>
          <input type="checkbox" checked={checked.has(key)} onChange={() => onToggleScheme(key)} />
          <span title={boundary ? `${label} - plots and boundary` : `${label} - plots (no boundary drawn)`}>{label}</span>
          <small>{count.toLocaleString()}</small>
        </label>
      ))}
      <label className="layer-panel__scope-sector">
        <span>Sector</span>
        <select value={sector ?? ''} onChange={(event) => onSelectSector(event.target.value)} aria-label="Zoom to a sector">
          <option value="">All sectors</option>
          {catalog.sectors.map(({ number, label, count }) => (
            <option key={number} value={number}>{`${label} (${count.toLocaleString()} plots)`}</option>
          ))}
        </select>
      </label>
      {onRoadWidth && (
        <label className="layer-panel__scope-sector">
          <span>Road width</span>
          <select value={roadWidth} onChange={(event) => onRoadWidth(event.target.value)} aria-label="Show plots by the width of their road">
            {ROAD_WIDTH_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          <small className="layer-panel__scope-hint">The widest road within 6 m of the plot.</small>
        </label>
      )}
    </div>
  )
}

function CitySelect({ city, onCityChange }) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const selectedIndex = cities.findIndex((item) => item.id === city)

  useEffect(() => {
    if (isOpen) {
      containerRef.current
        ?.querySelectorAll('[role="option"]')
        [selectedIndex]?.focus()
    }
  }, [isOpen, selectedIndex])

  function focusOption(index) {
    const options = containerRef.current?.querySelectorAll('[role="option"]')
    options?.[Math.max(0, Math.min(index, cities.length - 1))]?.focus()
  }

  function handleKeyDown(event) {
    const options = Array.from(containerRef.current?.querySelectorAll('[role="option"]') ?? [])
    const activeIndex = options.indexOf(document.activeElement)

    if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      setIsOpen(false)
      triggerRef.current?.focus()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!isOpen) {
        setIsOpen(true)
      } else {
        focusOption(activeIndex < 0 ? selectedIndex : activeIndex + 1)
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!isOpen) {
        setIsOpen(true)
      } else {
        focusOption(activeIndex < 0 ? selectedIndex : activeIndex - 1)
      }
    } else if (event.key === 'Home' && isOpen) {
      event.preventDefault()
      focusOption(0)
    } else if (event.key === 'End' && isOpen) {
      event.preventDefault()
      focusOption(cities.length - 1)
    }
  }

  return (
    <div
      className="layer-panel__city-select"
      ref={containerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false)
      }}
      onKeyDown={handleKeyDown}
    >
      <button
        aria-controls="city-select-options"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-labelledby="city-select-label"
        className="layer-panel__city-select-trigger"
        onClick={() => setIsOpen((open) => !open)}
        ref={triggerRef}
        type="button"
      >
        <span>{cities.find((item) => item.id === city)?.label.trim()}</span>
        <span aria-hidden="true" className="layer-panel__city-select-arrow" />
      </button>
      {isOpen && (
        <div
          className="layer-panel__city-options"
          id="city-select-options"
          role="listbox"
          aria-labelledby="city-select-label"
        >
          {cities.map((item) => (
            <button
              aria-selected={item.id === city}
              className="layer-panel__city-option"
              key={item.id}
              onClick={() => {
                onCityChange(item.id)
                setIsOpen(false)
                triggerRef.current?.focus()
              }}
              role="option"
              title={item.label.trim()}
              type="button"
            >
              {item.label.trim()}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// What the slider shows: the transparency the person actually SEES. Automatically, a layer's fill also thins out as the map zooms in
// (config/zoomOpacity.js), so the number includes that; once the person moves the slider their value is used as it is.
const RAMP_OF = { 'vrindavan-layout': 'plots', 'vrindavan-landuse': 'landuse', 'vrindavan-masterplan-2031': 'masterplan' }
function shownTransparency(id, stacking, custom, zoom) {
  if (custom || !RAMP_OF[id]) return stacking
  return Math.min(100, Math.round(100 - (100 - stacking) * opacityAtZoom(RAMP_OF[id], zoom)))
}

function CityLayerPanel({
  city,
  layers,
  planningLayers,
  visibleLayers,
  propertyStatusEnabled,
  onPropertyStatusToggle,
  onCityChange,
  onLayerToggle,
  layerTransparency,
  customTransparency = {},
  zoom = 15,
  onLayerTransparencyChange,
  onLayerTransparencyReset,
  layoutScope,
  amenities = null,
}) {
  // the layers of the city in groups an officer thinks in; a city without descriptions gets one plain group
  const all = [...planningLayers, ...layers].sort((a, b) => drawOrder(b.id) - drawOrder(a.id))
  const groups = LAYER_GROUPS
    .map((group) => ({ ...group, items: all.filter(({ id }) => layerInfo(id).group === group.id) }))
    .concat([{ id: 'other', label: 'Layers', items: all.filter(({ id }) => !layerInfo(id).group) }])
    .filter(({ items }) => items.length)

  // one switch per group: if anything in it is showing, hide it all; otherwise show it all
  function toggleGroup(items) {
    const anyOn = items.some(({ id }) => visibleLayers[id])
    for (const { id } of items) if (Boolean(visibleLayers[id]) === anyOn) onLayerToggle(id)
  }

  return (
    <aside className="layer-panel" aria-label="Map locations and layers">
      <label className="layer-panel__city-label" id="city-select-label">
        Scheme
      </label>
      <CitySelect city={city} onCityChange={onCityChange} />

      {groups.map((group) => {
        const on = group.items.filter(({ id }) => visibleLayers[id]).length
        return (
          <section className="layer-group" key={group.id} aria-label={group.label}>
            <header className="layer-group__head">
              <h2>{group.label}</h2>
              <span className="layer-group__count">{on}/{group.items.length}</span>
              <button
                type="button"
                className="layer-group__all"
                aria-label={`${on ? 'Hide' : 'Show'} all ${group.label}`}
                onClick={() => toggleGroup(group.items)}
              >
                {on ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
              </button>
            </header>
            {group.items.map((item) => (
              <LayerCard
                key={item.id}
                item={item}
                visible={Boolean(visibleLayers[item.id])}
                transparency={shownTransparency(item.id, layerTransparency[item.id] ?? 0, customTransparency[item.id] !== undefined, zoom)}
                custom={customTransparency[item.id] !== undefined}
                onToggle={() => onLayerToggle(item.id)}
                onTransparency={(value) => onLayerTransparencyChange(item.id, value)}
                onTransparencyReset={() => onLayerTransparencyReset(item.id)}
              >
                {item.id === 'vrindavan-layout' && (
                  <label className="layer-panel__layer layer-card__option">
                    <input type="checkbox" checked={propertyStatusEnabled} onChange={onPropertyStatusToggle} />
                    <span>Colour by allotment status</span>
                  </label>
                )}
                {item.id === 'vrindavan-layout' && layoutScope && <LayoutScope scope={layoutScope} />}
              </LayerCard>
            ))}
          </section>
        )
      })}
      {amenities && (
        <section className="layer-group" aria-label="Amenities">
          <header className="layer-group__head">
            <h2>Amenities</h2>
            <span className="layer-group__count">{amenities.total}</span>
            <button type="button" className="layer-group__all" aria-label={`${amenities.visible ? 'Hide' : 'Show'} all amenities`} onClick={amenities.onToggle}>
              {amenities.visible ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
            </button>
          </header>
          <div className="amenity-kinds" aria-label="Kinds of amenity">
            <p className="amenity-kinds__help">Small icons that appear when you zoom in. Tick the kinds you want.</p>
            <div className="amenity-kinds__links">
              <button type="button" onClick={amenities.onAll}>All</button>
              <button type="button" onClick={amenities.onNone}>None</button>
            </div>
            {amenities.kinds.map(({ category, count }) => (
              <label className="amenity-kinds__row" key={category}>
                <input type="checkbox" checked={amenities.visible && !amenities.off.has(category)} disabled={!amenities.visible} onChange={() => amenities.onKindToggle(category)} />
                <img src={amenityIconUrl(category)} alt="" width="20" height="20" />
                <span>{category}</span>
                <b>{count}</b>
              </label>
            ))}
          </div>
        </section>
      )}
    </aside>
  )
}

export default CityLayerPanel
