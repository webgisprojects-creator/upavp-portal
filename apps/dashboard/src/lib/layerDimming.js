// While the Analysis is open the layer panel is replaced by the filters, so the map carries its own control: pick any visible layer and
// make it more or less transparent. This is a dimming of the whole layer (its picture), on top of what the layer does by itself.
export const DSS_PLOTS_ID = 'dss-plots' // the plots the Analysis selects and colours

// the layers that can be dimmed, the Analysis plots first, then the visible layers in the order of the map (topmost first)
export function dimmableLayers({ layers, visibleLayers, dssActive }) {
  return [
    ...(dssActive ? [{ id: DSS_PLOTS_ID, name: 'Analysis plots (selected)' }] : []),
    ...layers.filter(({ id }) => visibleLayers[id]).map(({ id, name }) => ({ id, name })),
  ]
}

export const clampDimming = (value) => Math.min(100, Math.max(0, Math.round(Number(value) || 0)))

// the share of the layer's own opacity that is kept: 0 % dimming = 1, 100 % = 0
export const opacityFactor = (dimming, id) => 1 - clampDimming(dimming?.[id] ?? 0) / 100
