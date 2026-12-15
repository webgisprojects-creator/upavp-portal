// What a site plan item can be: ONE list for the drawing colours, the legend and the details card. `raise` is how high (m) it
// stands in the 3D view. Order = legend order and drawing order (areas first, small things on top).
export const SITE_KINDS = [
  { id: 'green', label: 'Greenery and garden', fill: '#b9e3a1', stroke: '#4f9a3c', raise: 0 },
  { id: 'water', label: 'Swimming pools', fill: '#8fd3f4', stroke: '#1e87b5', raise: 0 },
  { id: 'basement', label: 'Basement ramp and roof', fill: '#d6d3d1', stroke: '#78716c', raise: 0 },
  { id: 'open', label: 'Open parking', fill: '#e8eef6', stroke: '#54789c', raise: 0, parking: true },
  { id: 'shed', label: 'Parking under tin shed', fill: '#fde3a7', stroke: '#b7791f', raise: 0, parking: true },
  { id: 'angled', label: 'Angled parking (south wall)', fill: '#e3d7f4', stroke: '#6b46c1', raise: 0, parking: true },
  { id: 'stilt', label: 'Stilt parking (under building)', fill: '#c7dbfa', stroke: '#2b6cb0', raise: 0, parking: true },
  { id: 'room', label: 'Hall, children\'s room, toilet', fill: '#f9c5c0', stroke: '#c0392b', raise: 3 },
  { id: 'stair', label: 'Stairs', fill: '#c9b8a6', stroke: '#6d4c41', raise: 3 },
  { id: 'lift', label: 'Lifts', fill: '#8d6e63', stroke: '#3e2723', raise: 3, dark: true },
  { id: 'access', label: 'Entries and galleries', fill: '#fff1c9', stroke: '#c9a227', raise: 0 },
  { id: 'service', label: 'DG set, transformer, services', fill: '#f4a261', stroke: '#a04d12', raise: 2 },
  { id: 'security', label: 'Guard rooms', fill: '#34495e', stroke: '#14212e', raise: 2.6, dark: true },
  { id: 'gate', label: 'Gates', fill: '#e11d48', stroke: '#881337', raise: 0, dark: true },
  { id: 'road', label: 'Roads', fill: '#9ca3af', stroke: '#4b5563', raise: 0 },
]
export const SITE_KIND = Object.fromEntries(SITE_KINDS.map((kind) => [kind.id, kind]))
