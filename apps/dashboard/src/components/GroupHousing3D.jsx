import { useEffect, useMemo, useRef, useState } from 'react'
import { Maximize, Minus, Plus, Search, X } from 'lucide-react'
import { OPEN_3D_EVENT, loadScene, makeProjector } from '../lib/groupHousing.js'
import { SITE_KIND, SITE_KINDS } from '../config/sitePlanKinds.js'
import '../style/GroupHousing3D.css'

const PLAN = { turn: 0, tilt: 0 }
const SOLID = { turn: 25, tilt: 50 }

// The site plan of one group housing plot, opened from the plot's popup (or ?gh=<plot>): a labelled plan first, 3D on demand.
function GroupHousing3D() {
  const [plot, setPlot] = useState(() => new URLSearchParams(window.location.search).get('gh'))
  const [scene, setScene] = useState(null)
  const [error, setError] = useState('')
  const closeRef = useRef(null)

  useEffect(() => {
    const open = (event) => setPlot(event.detail)
    window.addEventListener(OPEN_3D_EVENT, open)
    return () => window.removeEventListener(OPEN_3D_EVENT, open)
  }, [])
  useEffect(() => {
    if (!plot) return undefined
    let live = true
    setScene(null); setError('')
    loadScene(plot).then((data) => { if (live) { if (data) setScene(data); else setError(`No plan has been prepared for ${plot} yet.`) } })
      .catch(() => { if (live) setError('The plan could not be loaded. Try again.') })
    const onKey = (event) => { if (event.key === 'Escape') setPlot(null) }
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => { live = false; window.removeEventListener('keydown', onKey) }
  }, [plot])
  if (!plot) return null
  const meta = scene?.meta

  return (
    <div className="gh3d" role="dialog" aria-modal="true" aria-label={`Site plan of ${plot}`}>
      <div className="gh3d__panel">
        <header>
          <div>
            <h2>Group Housing {plot} <small>Site plan and building shape</small></h2>
            {meta && <p>{meta.sector} · {meta.scheme} · {meta.status === 'Alloted' ? 'Allotted' : meta.status} · {Math.round(meta.areaM2).toLocaleString('en-IN')} m²</p>}
          </div>
          <button ref={closeRef} type="button" className="gh3d__close" aria-label="Close site plan" onClick={() => setPlot(null)}><X size={18} aria-hidden="true" /></button>
        </header>
        {error && <p className="gh3d__message" role="alert">{error}</p>}
        {!scene && !error && <p className="gh3d__message" role="status">Loading the plan…</p>}
        {scene && <Explorer key={plot} scene={scene} />}
      </div>
    </div>
  )
}

function Explorer({ scene }) {
  const [mode, setMode] = useState('plan')
  const [view, setView] = useState(PLAN)
  const total = scene.floors?.count ?? 0
  const floorM = scene.floors?.metres ?? 3
  const [floors, setFloors] = useState(total)
  const [level, setLevel] = useState(0)
  const [solid, setSolid] = useState(80)
  const [photo, setPhoto] = useState(45)
  const [measures, setMeasures] = useState(false)
  const [hidden, setHidden] = useState(() => new Set())
  const [picked, setPicked] = useState(null)
  const [query, setQuery] = useState('')
  const counts = useMemo(() => scene.items.reduce((all, item) => ({ ...all, [item.kind]: (all[item.kind] ?? 0) + 1 }), {}), [scene])
  const parkingTotal = SITE_KINDS.filter(({ parking }) => parking).reduce((sum, { id }) => sum + (counts[id] ?? 0), 0)
  const item = scene.items.find(({ id }) => id === picked)
  const wanted = query.trim().toLowerCase()
  const found = wanted
    ? scene.items.filter((entry) => entry.kind !== 'road' && (entry.label.toLowerCase() === wanted || (wanted.length > 2 && entry.label.toLowerCase().includes(wanted)))).slice(0, 12)
    : []

  const switchMode = (next) => { setMode(next); setView(next === 'plan' ? PLAN : SOLID) }
  const toggle = (id) => setHidden((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const choose = (entry) => { setPicked(entry.id); setHidden((current) => { const next = new Set(current); next.delete(entry.kind); return next }) }

  return (
    <>
      <aside>
        <div className="gh3d__modes" role="group" aria-label="View">
          <button type="button" aria-pressed={mode === 'plan'} onClick={() => switchMode('plan')}>Site plan</button>
          <button type="button" aria-pressed={mode === '3d'} onClick={() => switchMode('3d')}>3D view</button>
        </div>

        <label className="gh3d__search">
          <Search size={15} aria-hidden="true" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find parking no. (e.g. 46, S12D) or hall" aria-label="Find an item" />
        </label>
        {wanted && (
          <div className="gh3d__found">
            {found.length ? found.map((entry) => <button key={entry.id} type="button" onClick={() => choose(entry)}>{SITE_KIND[entry.kind].parking ? `Parking ${entry.label}` : entry.label}</button>) : <span>Nothing by that name on this floor.</span>}
          </div>
        )}

        <div className="gh3d__card" aria-live="polite">
          {item ? (
            <>
              <h3>{SITE_KIND[item.kind].parking ? `Parking ${item.label}` : item.label}</h3>
              <p><i style={{ background: SITE_KIND[item.kind].fill, borderColor: SITE_KIND[item.kind].stroke }} />{SITE_KIND[item.kind].label}</p>
              {item.size && <p>Size on the drawing: <b>{item.size}</b></p>}
              {SITE_KIND[item.kind].parking && <p>Allotted to: <b>not linked yet</b></p>}
              {item.note && <p className="gh3d__muted">{item.note}</p>}
            </>
          ) : <p>Click anything on the plan to see what it is.</p>}
        </div>

        <h3 className="gh3d__heading">What is on this floor <small>{parkingTotal} parking bays</small></h3>
        <ul className="gh3d__legend">
          {SITE_KINDS.filter(({ id }) => counts[id]).map((kind) => (
            <li key={kind.id}>
              <label>
                <input type="checkbox" checked={!hidden.has(kind.id)} onChange={() => toggle(kind.id)} />
                <i style={{ background: kind.fill, borderColor: kind.stroke }} />
                <span>{kind.label}</span>
                {kind.id !== 'road' && <b>{counts[kind.id]}</b>}
              </label>
            </li>
          ))}
        </ul>

        <label className="gh3d__slider">Aerial photo {photo}%<input type="range" min="0" max="100" value={photo} onChange={(event) => setPhoto(Number(event.target.value))} /></label>
        <label className="gh3d__tick"><input type="checkbox" checked={measures} onChange={(event) => setMeasures(event.target.checked)} /> Boundary lengths and wall heights</label>
        {mode === '3d' && (
          <>
            <label className="gh3d__slider">Turn {view.turn}°<input type="range" min="0" max="359" value={view.turn} onChange={(event) => setView({ ...view, turn: Number(event.target.value) })} /></label>
            <label className="gh3d__slider">Tilt {view.tilt}°<input type="range" min="0" max="70" value={view.tilt} onChange={(event) => setView({ ...view, tilt: Number(event.target.value) })} /></label>
            <label className="gh3d__slider">Building transparency {100 - solid}%<input type="range" min="0" max="85" value={100 - solid} onChange={(event) => setSolid(100 - Number(event.target.value))} /></label>
            <label className="gh3d__slider">Floors shown above the stilt: {floors}<input type="range" min="0" max={total} value={floors} onChange={(event) => { setFloors(Number(event.target.value)); setLevel(0) }} /></label>
            <label className="gh3d__slider">Highlight floor: {level || 'none'}<input type="range" min="0" max={floors} value={level} onChange={(event) => setLevel(Number(event.target.value))} /></label>
            {level > 0 && <p>Floor {level} is about <b>{level * floorM}-{(level + 1) * floorM} m</b> above ground.</p>}
            <p className="gh3d__note">{total} floors: {scene.floors?.source}. Height assumes {floorM} m a floor, about <b>{(total + 1) * floorM} m</b> to the roof. <b>Estimated, not surveyed.</b></p>
          </>
        )}
        <p className="gh3d__muted">Read from: {scene.meta.survey}. Building outline, wall, pool and road lines come from the survey drawing; parking bays and rooms are approximate.</p>
      </aside>
      <Stage scene={scene} mode={mode} view={view} floors={floors} level={level} solid={solid} floorM={floorM} photo={photo} measures={measures} hidden={hidden} picked={picked} onPick={setPicked} onTurn={(turn) => setView((current) => ({ ...current, turn }))} />
    </>
  )
}

function Stage({ scene, mode, view, floors, level, solid, floorM, photo, measures, hidden, picked, onPick, onTurn }) {
  const box = useRef(null)
  const [size, setSize] = useState({ width: 800, height: 600 })
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState([0, 0])
  const drag = useRef(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width || 1, height: entry.contentRect.height || 1 }))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => { setZoom(1); setPan([0, 0]) }, [mode])

  const { point, points, imageMatrix, angle } = makeProjector(scene, view.turn, view.tilt)
  const height = mode === '3d' ? floorM * (floors + 1) : 0
  // frame the site (and the building's top in 3D)
  const corners = [...scene.compound.map((p) => point(p)), ...scene.blocks[0].map((p) => point(p, height))]
  const xs = corners.map(([x]) => x)
  const ys = corners.map(([, y]) => y)
  const fit = Math.max((Math.max(...xs) - Math.min(...xs)) / size.width, (Math.max(...ys) - Math.min(...ys)) / size.height) * 1.1
  const unit = fit / zoom // drawing units per screen pixel
  const centre = [(Math.max(...xs) + Math.min(...xs)) / 2 + pan[0], (Math.max(...ys) + Math.min(...ys)) / 2 + pan[1]]
  const viewBox = `${centre[0] - (size.width * unit) / 2} ${centre[1] - (size.height * unit) / 2} ${size.width * unit} ${size.height * unit}`

  const shown = scene.items.filter(({ kind }) => !hidden.has(kind))
  const ordered = [...shown].sort((a, b) => SITE_KINDS.findIndex(({ id }) => id === a.kind) - SITE_KINDS.findIndex(({ id }) => id === b.kind))
  const bayPx = 2.45 / scene.mpp / unit // screen width of one parking bay: numbers appear once they fit
  const text = (key, at, label, px, className, z = 0) => {
    const [x, y] = point(at, z)
    return <text key={key} x={x} y={y} className={className} fontSize={px * unit} strokeWidth={3 * unit}>{label}</text>
  }
  const walls = mode === '3d' && floors > 0
    ? scene.blocks[0].slice(0, -1).map((a, i) => {
      const b = scene.blocks[0][i + 1]
      const shade = Math.round(170 + 50 * Math.abs(Math.cos(Math.atan2(b[1] - a[1], b[0] - a[0]) + angle)))
      return { i, a, b, depth: (point(a)[1] + point(b)[1]) / 2, fill: `rgb(${shade},${shade - 14},${shade - 34})` }
    }).sort((m, n) => m.depth - n.depth)
    : []
  const seen = new Set()
  // is a point hidden behind (or under) the solid block? Walk from it towards the viewer: the line of sight rises as it goes,
  // and it is blocked if it passes through the footprint anywhere between the first floor and the roof
  const inFootprint = (x, y) => scene.blocks[0].reduce((inside, [ax, ay], i, ring) => {
    const [bx, by] = ring[(i + 1) % ring.length]
    return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside
  }, false)
  const covered = ([x, y], z = 0) => {
    if (!walls.length || view.tilt === 0) return false
    const run = Math.tan((view.tilt * Math.PI) / 180) / scene.mpp // drawing units towards the viewer per metre of height
    for (let h = Math.max(floorM, z + 0.5); h <= height; h += 0.5) {
      if (inFootprint(x + (h - z) * run * Math.sin(angle), y + (h - z) * run * Math.cos(angle))) return true
    }
    return false
  }

  return (
    <div className="gh3d__stage" ref={box}>
      <svg
        className="gh3d__scene"
        viewBox={viewBox}
        role="img"
        aria-label="Site plan: drag to move, buttons to zoom"
        onPointerDown={(event) => { drag.current = { x: event.clientX, y: event.clientY, pan, turn: view.turn, moved: false } }}
        onPointerUp={() => { drag.current = null }}
        onPointerLeave={() => { drag.current = null }}
        onPointerMove={(event) => {
          if (!drag.current) return
          const dx = event.clientX - drag.current.x
          const dy = event.clientY - drag.current.y
          if (Math.abs(dx) + Math.abs(dy) < 5 && !drag.current.moved) return
          drag.current.moved = true
          if (mode === '3d') onTurn(Math.round((((drag.current.turn + dx / 3) % 360) + 360) % 360))
          else setPan([drag.current.pan[0] - dx * unit, drag.current.pan[1] - dy * unit])
        }}
        onWheel={(event) => setZoom((z) => Math.min(8, Math.max(0.6, z * (event.deltaY < 0 ? 1.15 : 1 / 1.15))))}
      >
        <image href={scene.image} width={scene.size[0]} height={scene.size[1]} transform={imageMatrix} opacity={photo / 100} />
        <polygon points={points(scene.compound)} className="gh3d__site" fillOpacity={1 - photo / 130} />
        <polygon points={points(scene.blocks[0])} className="gh3d__footprint" />
        {ordered.filter(({ ring }) => ring).map((entry) => {
          const kind = SITE_KIND[entry.kind]
          const raise = mode === '3d' ? kind.raise : 0
          return (
            <g key={entry.id} className={`gh3d__item${picked === entry.id ? ' is-picked' : ''}`} onClick={() => onPick(entry.id)}>
              <title>{kind.parking ? `Parking ${entry.label}` : entry.label}</title>
              {raise > 0 && entry.ring.map((a, i) => <polygon key={i} points={`${points([a, entry.ring[(i + 1) % entry.ring.length]])} ${points([entry.ring[(i + 1) % entry.ring.length], a], raise)}`} fill={kind.stroke} fillOpacity="0.75" />)}
              <polygon points={points(entry.ring, raise)} fill={kind.fill} stroke={kind.stroke} strokeWidth={1.2 * unit} />
            </g>
          )
        })}
        {[['plantation', '#2f9e44'], ['road', '#6b7280']].map(([name, colour]) => (scene.surveyLines?.[name] ?? []).map((line, i) => <polyline key={`${name}${i}`} points={points(line)} fill="none" stroke={colour} strokeWidth={1.4 * unit} />))}
        <polygon points={points(scene.compound)} className="gh3d__wall" strokeWidth={2.5 * unit} />
        <polyline points={points(scene.parcel)} className="gh3d__parcel" strokeWidth={2 * unit} strokeDasharray={`${8 * unit} ${6 * unit}`} />
        {walls.length > 0 && (
          <g className="gh3d__tower">
            {walls.map((wall) => (
              <g key={wall.i}>
                <polygon points={`${points([wall.a, wall.b], floorM)} ${points([wall.b, wall.a], height)}`} fill={wall.fill} fillOpacity={solid / 100} stroke="#6b5a45" strokeWidth={0.6 * unit} />
                {level > 0 && <polygon points={`${points([wall.a, wall.b], level * floorM)} ${points([wall.b, wall.a], (level + 1) * floorM)}`} fill="#f59f00" />}
                {Array.from({ length: floors }, (_, i) => <polyline key={i} className="gh3d__floor" points={points([wall.a, wall.b], (i + 1) * floorM)} strokeWidth={0.8 * unit} />)}
              </g>
            ))}
            <polygon points={points(scene.blocks[0], height)} fill="#e9dcc4" fillOpacity={solid / 100} stroke="#6b5a45" strokeWidth={unit} />
          </g>
        )}
        <g className="gh3d__labels">
          {shown.filter((entry) => picked === entry.id || !covered(entry.at, mode === '3d' ? SITE_KIND[entry.kind].raise : 0)).map((entry) => {
            const kind = SITE_KIND[entry.kind]
            const z = mode === '3d' ? kind.raise : 0
            if (kind.parking) return bayPx >= 17 || picked === entry.id ? text(entry.id, entry.at, entry.label, Math.min(12, Math.max(9, bayPx * 0.42)), 'gh3d__number', z) : null
            // one name per kind of repeated thing when zoomed out, all of them when close
            const repeated = ['stair', 'lift', 'access', 'road', 'green'].includes(entry.kind)
            if (repeated && bayPx < 26) { if (seen.has(entry.label)) return null; seen.add(entry.label) }
            return text(entry.id, entry.at, entry.label, 12, `gh3d__name${kind.dark ? ' gh3d__name--onDark' : ''}`, z)
          })}
          {measures && scene.dims.map((dim, i) => text(`d${i}`, dim.at, dim.text, 11, 'gh3d__dim'))}
        </g>
      </svg>
      <div className="gh3d__zoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(8, z * 1.4))}><Plus size={16} aria-hidden="true" /></button>
        <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, z / 1.4))}><Minus size={16} aria-hidden="true" /></button>
        <button type="button" aria-label="Fit the whole site" onClick={() => { setZoom(1); setPan([0, 0]) }}><Maximize size={16} aria-hidden="true" /></button>
      </div>
      <p className="gh3d__hint">{mode === '3d' ? 'Drag to turn' : 'Drag to move'} · scroll or + to zoom{bayPx < 17 ? ' · zoom in for parking numbers' : ''}{mode === 'plan' ? ' · north is up' : ''}</p>
    </div>
  )
}

export default GroupHousing3D
