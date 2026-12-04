// Two levels of highlight, so the eye knows which is which:
//   MATCH     what a filter or a chart bar picked out (the system's answer, often thousands of plots): a light amber wash,
//             thin edge. It stays quiet so the map underneath is still readable.
//   SELECTION the one plot (or the few) the person clicked or opened from the table: strong cyan outline on a dark casing,
//             the GIS convention for "selected". Drawn above the matches. No data class or boundary uses this colour solid.
export const MATCH = { fill: 'rgba(255, 193, 7, 0.26)', stroke: '#a15c00', swatch: 'rgba(255, 193, 7, 0.45)' }
export const SELECTION = { fill: 'rgba(0, 229, 255, 0.22)', stroke: '#00e5ff', casing: '#06323c' }

export const matchWidth = (zoom) => (zoom < 15 ? 0.5 : zoom < 17 ? 0.9 : 1.4)
