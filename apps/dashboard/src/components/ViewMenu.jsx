import { useCallback, useRef, useState } from 'react'
import { Check, ChevronDown, LayoutGrid } from 'lucide-react'
import { MAP_VIEWS } from '../config/mapViews.js'
import { useDismiss } from '../lib/useDismiss.js'

// Picks what the map is for. Each view switches on only the layers that answer its question.
function ViewMenu({ activeView, onViewChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, ref, close)
  const current = MAP_VIEWS.find(({ id }) => id === activeView)

  return (
    <div className="map-actions__dropdown view-menu" ref={ref}>
      <button
        type="button"
        className="map-actions__button map-actions__dropdown-trigger"
        aria-expanded={open}
        aria-controls="view-menu-list"
        onClick={() => setOpen((value) => !value)}
      >
        <LayoutGrid size={16} aria-hidden="true" />
        <span className="view-menu__label">Map view</span>
        <span className="basemap-switcher__selected">{current ? current.label : 'Custom'}</span>
        <ChevronDown size={14} aria-hidden="true" className="map-actions__chevron" />
      </button>
      <div className="map-actions__dropdown-menu view-menu__list" id="view-menu-list" hidden={!open} role="listbox" aria-label="Map view">
        {MAP_VIEWS.map((view) => (
          <button
            key={view.id}
            type="button"
            role="option"
            aria-selected={activeView === view.id}
            className="view-menu__item"
            onClick={() => { onViewChange(view.id); setOpen(false) }}
          >
            <span className="view-menu__check">{activeView === view.id && <Check size={16} aria-hidden="true" />}</span>
            <span>
              <strong>{view.label}</strong>
              <small>{view.question}</small>
            </span>
          </button>
        ))}
        {!current && <p className="view-menu__custom">Custom: you changed layers by hand. Pick a view to start from a clean map.</p>}
      </div>
    </div>
  )
}

export default ViewMenu
