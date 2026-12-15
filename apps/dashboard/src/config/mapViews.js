// Map views: a view answers ONE question and switches on exactly the layers that answer it, nothing else. Too many layers at
// once is the main reason a GIS map confuses people (Esri's cartography guidance: let the thematic layer be the figure and keep
// the reference layers few and quiet). Switching a single layer by hand afterwards makes the view "Custom".
// Layer ids are the ones in App.jsx. A view also says which layers PAIR with it, so a boundary never appears without its reason.
export const MAP_VIEWS = [
  {
    id: 'overview',
    label: 'Scheme overview',
    question: 'Where are the schemes and sectors, and how big is each?',
    layers: ['vrindavan-layout', 'vrindavan-scheme-boundary', 'vrindavan-sector-boundary'],
    focus: ['vrindavan-scheme-boundary', 'vrindavan-sector-boundary'],
  },
  {
    id: 'plots',
    label: 'Plots and roads',
    question: 'Which plot is where, and what is its type, size and road width?',
    layers: ['vrindavan-layout', 'vrindavan-roads', 'vrindavan-railway', 'vrindavan-sector-boundary'],
    focus: ['vrindavan-layout', 'vrindavan-roads'],
  },
  {
    id: 'landuse',
    label: 'Land use (As per Layout)',
    question: 'What is each block used for, and is it built?',
    layers: ['vrindavan-landuse', 'vrindavan-roads', 'vrindavan-sector-boundary', 'vrindavan-scheme-boundary'],
    focus: ['vrindavan-landuse'],
  },
  {
    id: 'acquisition',
    label: 'Acquisition (Dhara)',
    question: 'Which land is notified under Dhara 28 and Dhara 32, village by village?',
    layers: ['vrindavan-village-cadastral', 'vrindavan-village-boundary', 'dhara-28', 'dhara-32', 'vrindavan-scheme-boundary'],
    focus: ['dhara-32', 'dhara-28', 'vrindavan-village-cadastral'],
  },
  {
    id: 'masterplan',
    label: 'Masterplan 2031',
    question: 'How does the scheme sit in the Lucknow Masterplan 2031?',
    layers: ['vrindavan-masterplan-2031', 'vrindavan-layout', 'vrindavan-scheme-boundary'],
    focus: ['vrindavan-layout', 'vrindavan-scheme-boundary'], // the plots are outlines here, drawn over the Masterplan colours
    quietNames: ['vrindavan-layout'], // the names here are the Masterplan's land uses, not 5,000 plot categories on top of them
  },
]

export const DEFAULT_VIEW = 'overview'
// the layers to bring to the front in a view (none for Custom: the App then uses the layer switched on last)
export const viewFocus = (id) => viewById(id)?.focus ?? []
export const viewQuietNames = (id) => viewById(id)?.quietNames ?? []
export const viewById = (id) => MAP_VIEWS.find((view) => view.id === id)

// visibility of every layer for a view: on for the view's layers, off for all the others
export function viewVisibility(viewId, allLayerIds) {
  const view = viewById(viewId)
  return Object.fromEntries(allLayerIds.map((id) => [id, Boolean(view?.layers.includes(id))]))
}
