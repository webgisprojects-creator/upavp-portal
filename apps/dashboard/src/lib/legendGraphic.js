export function getLegendGraphicUrl(
  wmsUrl,
  layer,
  style = '',
  legendOptions = 'forceLabels:off;forceTitles:off',
  sldBody = '',
) {
  const params = new URLSearchParams({
    SERVICE: 'WMS',
    VERSION: '1.1.1',
    REQUEST: 'GetLegendGraphic',
    FORMAT: 'image/png',
    LAYER: layer,
    WIDTH: '20',
    HEIGHT: '20',
  })
  if (style) params.set('STYLE', style)
  if (sldBody) params.set('SLD_BODY', sldBody)
  if (legendOptions) params.set('LEGEND_OPTIONS', legendOptions)

  const [url, fragment] = wmsUrl.split('#', 2)
  const separator = url.includes('?') ? (url.endsWith('?') || url.endsWith('&') ? '' : '&') : '?'
  return `${url}${separator}${params}${fragment ? `#${fragment}` : ''}`
}
