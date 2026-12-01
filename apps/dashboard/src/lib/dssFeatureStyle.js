import { themeClass, DSS_THEMES } from '../config/dssThemes.js'

// Small selections would be invisible when zoomed out (a plot is only a few pixels): they also get a dot.
export const DOT_MAX_FEATURES = 600
export const DOT_BELOW_ZOOM = 16

export function dssFeatureStyle({ theme, value, zoom, selectedCount }) {
  const { color: fillColor, missing = false } = themeClass(theme, value ?? '')
  return {
    fillColor,
    missing,
    strokeColor: '#1c1c1c',
    strokeWidth: zoom >= DOT_BELOW_ZOOM ? 1 : 0.4,
    dot: selectedCount > 0 && selectedCount <= DOT_MAX_FEATURES && zoom < DOT_BELOW_ZOOM,
  }
}

export function dssThemeProperty(theme) {
  return DSS_THEMES[theme].property
}
