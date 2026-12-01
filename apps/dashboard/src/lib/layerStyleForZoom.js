export function layerStyleForZoom(item, zoom, propertyStatusEnabled) {
  if (!item.zoomStyle) return ''
  if (propertyStatusEnabled) return item.zoomStyle.statusStyle
  return zoom >= item.zoomStyle.threshold ? item.zoomStyle.style : ''
}
