import { useState } from 'react'

const basemaps = [
  { id: 'osm', label: 'OSM' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'none', label: 'Remove' },
]

function BasemapSwitcher({ selectedBasemap, onBasemapChange, placeNames, onPlaceNamesChange }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const selectedLabel = basemaps.find(({ id }) => id === selectedBasemap)?.label ?? 'Basemap'

  return (
    <div className="map-actions__dropdown basemap-switcher">
      <button
        aria-controls="basemap-menu"
        aria-expanded={menuOpen}
        className="map-actions__button map-actions__dropdown-trigger basemap-switcher__trigger"
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <svg aria-hidden="true" className="map-actions__trigger-icon" viewBox="0 0 16 16">
          <path d="m2 4 4-2 4 2 4-2v10l-4 2-4-2-4 2zM6 2v10m4-8v10" />
        </svg>
        Basemap
        <span className="basemap-switcher__selected">{selectedLabel}</span>
        <span className="map-actions__measure-chevron" aria-hidden="true">
          {menuOpen ? '▴' : '▾'}
        </span>
      </button>
      <div
        className="map-actions__dropdown-menu map-actions__dropdown-options basemap-switcher__menu"
        hidden={!menuOpen}
        id="basemap-menu"
        role="group"
        aria-label="Choose map style"
      >
        {basemaps.map((basemap) => (
          <button
            className="map-actions__button basemap-switcher__button"
            type="button"
            key={basemap.id}
            aria-pressed={selectedBasemap === basemap.id}
            title={basemap.id === 'none' ? 'Remove basemap' : undefined}
            onClick={() => {
              onBasemapChange(basemap.id)
              setMenuOpen(false)
            }}
          >
            <svg aria-hidden="true" className="map-actions__tool-icon" viewBox="0 0 16 16">
              {basemap.id === 'none'
                ? <path d="m3 3 10 10M6 2h7v7M2 6v8h8" />
                : <path d="m2 4 4-2 4 2 4-2v10l-4 2-4-2-4 2zM6 2v10m4-8v10" />}
            </svg>
            {basemap.label}
          </button>
        ))}
        {(selectedBasemap === 'hybrid' || selectedBasemap === 'satellite') && (
          <label className="basemap-switcher__names">
            <input type="checkbox" checked={placeNames} onChange={(event) => onPlaceNamesChange(event.target.checked)} />
            Place names
          </label>
        )}
      </div>
    </div>
  )
}

export default BasemapSwitcher
