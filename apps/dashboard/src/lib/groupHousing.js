// Group housing plans that have been prepared for 3D. Each installation keeps its data in <dashboard>/gh-local/ (index.json maps a
// plot number to a scene file + its aerial picture). No data there means no button: the feature is invisible.
export const OPEN_3D_EVENT = 'upavp:open-3d'
const base = () => `${import.meta.env?.BASE_URL ?? '/'}gh-local/`

let indexPromise = null
export function loadGroupHousingIndex(fetchImpl = fetch) {
  indexPromise ??= fetchImpl(`${base()}index.json`)
    .then((response) => (response.ok && response.headers.get('content-type')?.includes('json') ? response.json() : {}))
    .catch(() => ({}))
  return indexPromise
}
export const normalisePlot = (plot) => String(plot ?? '').toUpperCase().replace(/\s+/g, '')
export async function loadScene(plot, fetchImpl = fetch) {
  const index = await loadGroupHousingIndex(fetchImpl)
  const name = index[normalisePlot(plot)]
  if (!name) return null
  const response = await fetchImpl(`${base()}${name}.json`)
  return response.ok ? { ...(await response.json()), image: `${base()}${name}.jpg` } : null
}
export const openGroupHousing = (plot) => window.dispatchEvent(new CustomEvent(OPEN_3D_EVENT, { detail: normalisePlot(plot) }))

// A light axonometric projection drawn as SVG: turn (degrees), tilt (degrees), height in metres. No WebGL, no graphics card.
export function makeProjector({ size, mpp }, turn, tilt) {
  const angle = (turn * Math.PI) / 180
  const lean = (tilt * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const ky = Math.cos(lean)
  const kz = Math.sin(lean) / mpp
  const [cx, cy] = [size[0] / 2, size[1] / 2]
  const point = ([px, py], z = 0) => {
    const x = px - cx
    const y = py - cy
    return [x * cos - y * sin, (x * sin + y * cos) * ky - z * kz]
  }
  const points = (ring, z = 0) => ring.map((p) => point(p, z).map((v) => v.toFixed(1)).join(',')).join(' ')
  const origin = point([0, 0])
  return { point, points, kz, angle, imageMatrix: `matrix(${cos} ${sin * ky} ${-sin} ${cos * ky} ${origin[0]} ${origin[1]})` }
}
