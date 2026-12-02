import { useCallback, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { useDismiss } from '../lib/useDismiss.js'
import CadastralSearch from './CadastralSearch.jsx'
import LayoutSearch from './LayoutSearch.jsx'

// One place to find a parcel: by plot (scheme, sector, plot number) or by gata (village, gata number).
function FindMenu({ map, city, cadastralLayer, layoutLayer, onReset }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState(layoutLayer ? 'plot' : 'gata')
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, ref, close)
  const tabs = [...(layoutLayer ? [['plot', 'Plot']] : []), ['gata', 'Gata']]
  const active = tabs.some(([id]) => id === tab) ? tab : tabs[0][0]

  return (
    <div className="map-actions__dropdown find-menu" ref={ref}>
      <button
        type="button"
        className="map-actions__button map-actions__dropdown-trigger find-menu__trigger"
        aria-expanded={open}
        aria-controls="find-menu-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <Search size={16} aria-hidden="true" />
        Find
        <ChevronDown size={14} aria-hidden="true" className="map-actions__chevron" />
      </button>
      <div className="map-actions__dropdown-menu find-menu__panel" id="find-menu-panel" hidden={!open}>
        <div className="find-menu__tabs" role="tablist" aria-label="Find by">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active === id}
              className="find-menu__tab"
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {layoutLayer && (
          <div role="tabpanel" hidden={active !== 'plot'}>
            <LayoutSearch key={layoutLayer} map={map} layer={layoutLayer} onReset={onReset} />
          </div>
        )}
        <div role="tabpanel" hidden={active !== 'gata'}>
          <CadastralSearch key={city} map={map} city={city} layer={cadastralLayer} onReset={onReset} />
        </div>
      </div>
    </div>
  )
}

export default FindMenu
