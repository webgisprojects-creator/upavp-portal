import { themeClass, DSS_THEMES } from '../config/dssThemes.js'
import { opacityAtZoom } from '../config/zoomOpacity.js'

// A selection that is only part of the plots would be invisible when zoomed out (a plot is only a few pixels): its plots also get a dot.
// Up to 9,000 plots (the biggest road width group is 7,883); the whole map (19,197) is not a selection to point out. The more plots, the smaller the dot.
export const DOT_MAX_FEATURES = 9000
export const DOT_BELOW_ZOOM = 16
export const dotRadius = (count) => (count <= 600 ? 6 : count <= 3000 ? 4.5 : 3.5)

export function dssFeatureStyle({ theme, value, nature, zoom, selectedCount }) {
  const { color: fillColor, missing = false } = themeClass(theme, value ?? '', nature)
  return {
    fillColor,
    fillOpacity: opacityAtZoom('plots', zoom), // the same as the map server's plot styles: lighter when zoomed in
    missing,
    strokeColor: '#1c1c1c',
    strokeWidth: zoom >= DOT_BELOW_ZOOM ? 1 : 0.4,
    dot: selectedCount > 0 && selectedCount <= DOT_MAX_FEATURES && zoom < DOT_BELOW_ZOOM,
    dotRadius: dotRadius(selectedCount),
  }
}

export function dssThemeProperty(theme) {
  return DSS_THEMES[theme].property
}

// '#rrggbb' with an opacity, as the canvas colour the map draws with
export function withOpacity(hex, opacity) {
  const value = parseInt(hex.slice(1), 16)
  return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${opacity})`
}
