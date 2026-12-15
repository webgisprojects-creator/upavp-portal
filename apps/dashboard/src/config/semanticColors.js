// Colours that mean ONE thing everywhere (map, legend, charts, analysis). Read this before adding a colour anywhere.
//
// GREEN IS RESERVED for parks, green belt and other vegetated public green space. No other class may use a green
// (hue 80 to 170): not a scheme, a village, a payment step, a status, a type. The tests (semanticColors.test.js) enforce it.
export const PARK_GREEN = '#43b04a' // parks, open space, recreational
export const GREEN_BELT = '#1d6a35' // green belt: the same hue as a park, clearly darker
export const FOREST_GREEN = '#2f8a4a' // forest, orchards, green areas

// The plot's nature (database column, rules in lucknow.category_nature) decides: a park or a green belt is drawn green under EVERY
// colouring (type, status, scheme, payment, land use) and under every highlight. Returns the colour, or null for any other plot.
export const greenOfNature = (nature) => (nature === 'park' ? PARK_GREEN : nature === 'green-belt' ? GREEN_BELT : null)

// "not recorded" is always white with a hatch on the map, and a neutral grey in charts and swatches.
export const NOT_RECORDED_GREY = '#cfd8dc'

// '#rrggbb' -> hue in degrees (0 to 360), or -1 for a grey
export function hueOf(hex) {
  const v = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((n) => n / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max - min < 0.05) return -1
  const d = max - min
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}

// a colour a person reads as "green": hue 80 to 170 with some colour in it
export const isGreen = (hex) => {
  const h = hueOf(hex)
  return h >= 80 && h <= 170
}
