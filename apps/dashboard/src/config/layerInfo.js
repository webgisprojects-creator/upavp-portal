// What each Vrindavan layer IS, in words an officer can use: which group it sits in, what it shows, where the information
// comes from, what is drawn on it and from which zoom, and whether a click on it returns anything. The layer panel, its info
// popover and the click popup all read this one list. Another scheme adds its layers here.
//
// zoom: the web-map zoom from which each kind of writing appears (the map styles in geoserver/tools decide this; keep in step)
export const LAYER_GROUPS = [
  { id: 'plots', label: 'Plots and land use' },
  { id: 'roads', label: 'Roads and rail' },
  { id: 'boundaries', label: 'Boundaries and statutory lines' },
  { id: 'parcels', label: 'Land records' },
]

export const LAYER_INFO = {
  'vrindavan-layout': {
    group: 'plots',
    summary: 'Every plot of the scheme, coloured by scheme, then by property type (As per PEMS) when you zoom in.',
    source: 'Layout records from the architect-planners; allotment and payment from PEMS (estate offices).',
    writes: 'Plot type from zoom 17, plot numbers from zoom 18',
    clickable: 'Plot record: category, area, status, payment',
  },
  'vrindavan-landuse': {
    group: 'plots',
    summary: 'What each block of the 20 sectors is used for (residential, commercial, parks, institutions, utilities), and whether it is built.',
    source: 'Land-use file of the GIS team (all sectors), classes cleaned.',
    writes: 'Land-use names from zoom 16',
    clickable: 'Land use (As per Layout), sub-class, sector, built or not built',
  },
  'vrindavan-masterplan-2031': {
    group: 'plots',
    summary: 'What the Lucknow Masterplan 2031 proposes for the land. Plots show as outlines above it.',
    source: 'Lucknow Masterplan 2031 (LDA).',
    writes: 'Land-use names from zoom 15',
    clickable: 'Proposed land use',
  },
  'vrindavan-roads': {
    group: 'roads',
    summary: 'Road surfaces with their centre line, width arrows and names, as on a planning drawing.',
    source: 'Layout road drawing (right-of-way widths).',
    writes: 'Road names from zoom 14 (lanes from 17), widths from zoom 17',
    clickable: 'Road width, and Street View for the spot',
  },
  'vrindavan-railway': {
    group: 'roads',
    summary: 'The railway line crossing the scheme. Railway land stays with the plots.',
    source: 'Layout drawing.',
    writes: 'Line only',
    clickable: 'Railway line type',
  },
  'vrindavan-scheme-boundary': {
    group: 'boundaries',
    summary: 'The outline of each scheme part (Vrindavan Yojana No.-1 to No.-4).',
    source: 'Scheme boundary drawing.',
    writes: 'Scheme names at zoom 12 to 14',
    clickable: 'Scheme name',
  },
  'vrindavan-sector-boundary': {
    group: 'boundaries',
    summary: 'The 19 sectors of the scheme.',
    source: 'Sector layout drawing.',
    writes: 'Sector numbers at zoom 14 to 17',
    clickable: 'Sector number',
  },
  'vrindavan-village-boundary': {
    group: 'boundaries',
    summary: 'Revenue villages the scheme lies in.',
    source: 'Revenue records.',
    writes: 'Village names at zoom 13 to 15',
    clickable: 'Village name',
  },
  'dhara-28': {
    group: 'boundaries',
    summary: 'Land notified for acquisition (Section 28), preliminary notification: the official boundary, one area per village.',
    source: 'Section 28 boundary supplied by the Parishad.',
    writes: 'Line only',
    clickable: 'Village and area',
  },
  'dhara-32': {
    group: 'boundaries',
    summary: 'Land finally declared under Section 32 of the Act.',
    source: 'Acquisition notification.',
    writes: 'Line only',
    clickable: 'Notification details',
  },
  'vrindavan-village-cadastral': {
    group: 'parcels',
    summary: 'Revenue (gata) parcels of the villages.',
    source: 'Revenue maps.',
    writes: 'Gata numbers from zoom 17',
    clickable: 'Gata number and village',
  },
}

export const layerInfo = (id) => LAYER_INFO[id] ?? { group: null, summary: '', source: '', writes: '', clickable: '' }
