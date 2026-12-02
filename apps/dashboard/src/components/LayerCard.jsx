import { useState } from 'react'
import { Eye, EyeOff, Info, RotateCcw } from 'lucide-react'
import { hasOpacitySlider } from '../config/layerOrder.js'
import { layerInfo } from '../config/layerInfo.js'
import { OVERLAY_SYMBOLS } from '../config/overlaySymbols.js'

// A small picture of how the layer is drawn: a line sample for lines, a colour for filled layers
function Sample({ id }) {
  const symbol = OVERLAY_SYMBOLS[id]
  if (!symbol) return <span className="layer-card__fill" aria-hidden="true" />
  return (
    <svg className="layer-card__line" viewBox="0 0 28 14" aria-hidden="true">
      {symbol.area && <rect x="0.5" y="2" width="27" height="10" rx="1" fill={symbol.area} stroke={symbol.casing} />}
      {!symbol.area && symbol.casing && <line x1="0" y1="7" x2="28" y2="7" stroke={symbol.casing} strokeWidth={symbol.width + 2} />}
      <line x1="0" y1="7" x2="28" y2="7" stroke={symbol.color} strokeWidth={symbol.width} strokeDasharray={symbol.dash || undefined} />
    </svg>
  )
}

// One layer: switch, how it looks, what it is (on demand), and its transparency while it is on.
function LayerCard({ item, visible, transparency, custom, onToggle, onTransparency, onTransparencyReset, children }) {
  const [infoOpen, setInfoOpen] = useState(false)
  const info = layerInfo(item.id)
  const slider = hasOpacitySlider(item.id)

  return (
    <div className={`layer-card${visible ? ' layer-card--on' : ''}`}>
      <div className="layer-card__row">
        <button
          type="button"
          className="layer-card__eye"
          aria-pressed={visible}
          aria-label={`${visible ? 'Hide' : 'Show'} ${item.name}`}
          onClick={onToggle}
        >
          {visible ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
        </button>
        <Sample id={item.id} />
        <span className="layer-card__name">{item.name}</span>
        {info.summary && (
          <button
            type="button"
            className="layer-card__info"
            aria-expanded={infoOpen}
            aria-label={`About ${item.name}`}
            onClick={() => setInfoOpen((open) => !open)}
          >
            <Info size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {infoOpen && (
        <dl className="layer-card__about">
          <dt>What it shows</dt><dd>{info.summary}</dd>
          <dt>Where it comes from</dt><dd>{info.source}</dd>
          <dt>Writing on the map</dt><dd>{info.writes}</dd>
          <dt>Click gives</dt><dd>{info.clickable}</dd>
        </dl>
      )}
      {visible && slider && (
        <label className="layer-panel__transparency">
          <input
            type="range"
            min="0"
            max="100"
            value={transparency}
            aria-label={`${item.name} transparency`}
            title="Transparency"
            onChange={(event) => onTransparency(Number(event.target.value))}
          />
          <output className={custom ? 'is-custom' : ''}>{transparency}%{!custom && <em>auto</em>}</output>
          {custom && (
            <button
              type="button"
              className="layer-panel__reset"
              title="Back to the automatic setting"
              aria-label={`Reset ${item.name} transparency`}
              onClick={(event) => { event.preventDefault(); onTransparencyReset() }}
            >
              <RotateCcw size={12} aria-hidden="true" />
            </button>
          )}
        </label>
      )}
      {visible && children}
    </div>
  )
}

export default LayerCard
