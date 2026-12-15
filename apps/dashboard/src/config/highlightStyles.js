// Two levels of highlight, so the eye knows which is which:
//   MATCH     what a filter or a chart bar picked out (the system's answer, often thousands of plots): a light amber wash,
//             thin edge. It stays quiet so the map underneath is still readable.
//   SELECTION the one plot (or the few) the person clicked or opened from the table: strong cyan outline on a dark casing,
//             the GIS convention for "selected". Drawn above the matches. No data class or boundary uses this colour solid.
export const MATCH = { fill: 'rgba(255, 193, 7, 0.26)', stroke: '#a15c00', swatch: 'rgba(255, 193, 7, 0.45)' }
export const SELECTION = { fill: 'rgba(0, 229, 255, 0.22)', stroke: '#00e5ff', casing: '#06323c' }

// a park or green belt keeps its green: no wash over it, only the edge
export const washFor = (fill, nature) => (nature === 'park' || nature === 'green-belt' ? 'rgba(0, 0, 0, 0)' : fill)

export const matchWidth = (zoom) => (zoom < 15 ? 0.5 : zoom < 17 ? 0.9 : 1.4)

// The roads of the chosen road width, drawn over the map server's road picture (a pale grey that is hard to see on the imagery):
// a white casing under a strong pink edge and fill. The dot is the same pink: the plots on those roads, seen from far away.
export const ROAD_MATCH = { fill: 'rgba(233, 30, 99, 0.5)', stroke: '#8a0038', casing: 'rgba(255, 255, 255, 0.95)', dot: '#e91e63' }
export const roadMatchWidths = (zoom) => ({ casing: zoom < 15 ? 5 : 7, edge: zoom < 15 ? 3 : 2.5 })
