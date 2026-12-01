import { getDssColor } from '../config/dssColors.js'

export function dssFeatureStyle({
  propertyType,
  status,
  zoom,
  zoomThreshold,
  propertyStatusEnabled,
}) {
  if (propertyStatusEnabled) {
    return {
      fillColor: getDssColor(status, 'administrativeStatus'),
      fillOpacity: 1,
      strokeColor: '#232323',
      strokeWidth: 1,
    }
  }

  if (zoom < zoomThreshold) {
    return {
      fillColor: 'rgba(0, 0, 0, 0)',
      fillOpacity: 1,
      strokeColor: '#777777',
      strokeWidth: 0.7,
    }
  }

  return {
    fillColor: getDssColor(propertyType, 'propertyType'),
    fillOpacity: String(propertyType ?? '').trim().toLowerCase() === 'vacant' ? 0.6 : 1,
    strokeColor: '#232323',
    strokeWidth: 1,
  }
}
