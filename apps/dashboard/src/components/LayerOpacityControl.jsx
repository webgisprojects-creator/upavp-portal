import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { clampDimming } from '../lib/layerDimming.js'
import '../style/LayerOpacityControl.css'

// On the map while the Analysis is open: choose one of the visible layers, then dim it or bring it back (0 % = as drawn, 100 % = hidden).
export default function LayerOpacityControl({ options, dimming, onChange, onReset }) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState('')
  if (!options.length) return null
  const current = options.some(({ id }) => id === picked) ? picked : options[0].id
  const value = clampDimming(dimming[current] ?? 0)
  return (
    <div className="layer-opacity">
      <button type="button" className="layer-opacity__button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={15} aria-hidden="true" /> Layer transparency
      </button>
      {open && (
        <div className="layer-opacity__panel">
          <label htmlFor="layer-opacity-layer">Layer</label>
          <select id="layer-opacity-layer" value={current} onChange={(event) => setPicked(event.target.value)}>
            {options.map(({ id, name }) => <option key={id} value={id}>{name}{dimming[id] ? ` (${clampDimming(dimming[id])}%)` : ''}</option>)}
          </select>
          <label htmlFor="layer-opacity-value">Transparency <strong>{value}%</strong></label>
          <input
            id="layer-opacity-value"
            type="range"
            min="0"
            max="100"
            step="5"
            value={value}
            onChange={(event) => onChange(current, clampDimming(event.target.value))}
          />
          <div className="layer-opacity__scale"><span>As drawn</span><span>Hidden</span></div>
          <button type="button" className="layer-opacity__reset" disabled={!value} onClick={() => onReset(current)}>Reset this layer</button>
        </div>
      )}
    </div>
  )
}
