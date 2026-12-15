// "Colour by allotment status" + a click on a status of the chart (Alloted, Vacant, Status not recorded, Other status): the map then shows ONLY
// the plots of that status, each filled by its property type (Residential, Non-residential, Type not recorded), the same colours as the rows
// of the chart. A second click (or the button under the chart) turns it off.
import { LAYOUT_FIELDS } from '../config/layoutFields.js'
import { colorOfRow, statusRowOf } from '../config/statusRows.js'
import { DOT_MAX_FEATURES, DOT_BELOW_ZOOM } from './dssFeatureStyle.js'

export const FOCUS_STATUSES = ['Alloted', 'Vacant', 'Status not recorded', 'Other status']
export const FOCUS_PROPERTIES = ['geom', 'property_t', 'nature'] // what the map needs of each plot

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
