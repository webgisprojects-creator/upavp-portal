import { themeClass, DSS_THEMES } from '../config/dssThemes.js'
import { opacityAtZoom } from '../config/zoomOpacity.js'

// Small selections would be invisible when zoomed out (a plot is only a few pixels): they also get a dot.
export const DOT_MAX_FEATURES = 600
export const DOT_BELOW_ZOOM = 16

export function dssFeatureStyle({ theme, value, landUse, zoom, selectedCount }) {
  const { color: fillColor, missing = false } = themeClass(theme, value ?? '', landUse)
  return {
    fillColor,
    fillOpacity: opacityAtZoom('plots', zoom), // the same as the map server's plot styles: lighter when zoomed in
    missing,
    strokeColor: '#1c1c1c',
    strokeWidth: zoom >= DOT_BELOW_ZOOM ? 1 : 0.4,
    dot: selectedCount > 0 && selectedCount <= DOT_MAX_FEATURES && zoom < DOT_BELOW_ZOOM,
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
