// "14,642 plots" and "203.78 ha · 14,642 plots": the figures shown next to a category in the layout chart and legend.
// Only the layout carries a plot count (the LULC charts have none, so they show the area alone).
export const plotsLabel = (count) =>
  typeof count === 'number' && count > 0 ? `${count.toLocaleString()} ${count === 1 ? 'plot' : 'plots'}` : ''

export const areaWithPlots = (area, count, digits) =>
  [`${area.toLocaleString(undefined, { maximumFractionDigits: digits })} ha`, plotsLabel(count)].filter(Boolean).join(' · ')
