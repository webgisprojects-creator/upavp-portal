// "Colour by allotment status" + a click on a status of the chart (Alloted, Vacant, Status not recorded, Other status): the map then shows ONLY
// the plots of that status, each filled by its property type (Residential, Non-residential, Type not recorded), the same colours as the rows
// of the chart. A second click (or the button under the chart) turns it off.
import { LAYOUT_FIELDS } from '../config/layoutFields.js'
import { colorOfRow, statusRowOf } from '../config/statusRows.js'
import { DOT_MAX_FEATURES, DOT_BELOW_ZOOM } from './dssFeatureStyle.js'

export const FOCUS_STATUSES = ['Alloted', 'Vacant', 'Status not recorded', 'Other status']

// the status that is in focus, or '' when none is
export function focusedStatus({ selection, statusColouring, layer }) {
  if (!statusColouring || !selection) return ''
  const { className, categoryProperty, subClassName, layer: selectedLayer } = selection
  if (categoryProperty !== LAYOUT_FIELDS.propertyStatus || subClassName) return ''
  if (layer && selectedLayer && selectedLayer !== layer) return ''
  return FOCUS_STATUSES.includes(className) ? className : ''
}

// the colour of a plot of the focused status: its property type, read as the chart reads it
export const focusPlotColor = (propertyType) => colorOfRow(statusRowOf(propertyType))

// the look of one plot at a zoom: see-through fill (the imagery shows), a thin edge, a dot when few plots are seen from far away
export function focusPlotLook({ propertyType, zoom, count, opacity }) {
  return {
    color: focusPlotColor(propertyType),
    fillOpacity: opacity,
    strokeWidth: zoom >= DOT_BELOW_ZOOM ? 1 : 0.4,
    dot: count > 0 && count <= DOT_MAX_FEATURES && zoom < DOT_BELOW_ZOOM,
  }
}

// The shapes of those plots come from the dashboard's own server (/api/layout/status-plots), exact to 0.1 m: the map server's WFS rounds every
// coordinate to 4 decimals (about 10 m) and small plots collapse into triangles.
// scope: { schemeValues (null = all), includeUnspecified, sectorValues (null = all), roadWidth } as the chart reads it; status '' = every status.
export function statusPlotsUrl({ apiBase, status = '', scope = null }) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (scope?.schemeValues) params.set('schemes', JSON.stringify(scope.schemeValues))
  if (scope?.includeUnspecified) params.set('unspecifiedScheme', 'true')
  if (scope?.sectorValues) params.set('sectors', JSON.stringify(scope.sectorValues))
  if (scope?.roadWidth) params.set('roadWidth', scope.roadWidth)
  return `${apiBase}/layout/status-plots?${params}`
}
