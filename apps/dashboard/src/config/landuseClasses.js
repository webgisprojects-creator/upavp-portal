import { PARK_GREEN, FOREST_GREEN } from './semanticColors.js'
// The land use of the Vrindavan sectors (layer vrindavan_landuse, column `landuse`): ONE list for the map style
// (geoserver/tools/make_landuse_style.mjs) and the on-screen legend, so they cannot disagree. Colours follow the Masterplan legend.
// `group` is the family shown in the legend. Values are the cleaned spellings loaded into the database.
export const LANDUSE_CLASSES = [
  { value: 'Residential', color: '#ffe45c', group: 'Residential' },
  { value: 'Rural', color: '#e9b55b', group: 'Residential' },
  { value: 'Commercial', color: '#2f5fc4', group: 'Commercial and mixed' },
  { value: 'Mixed', color: '#f59e42', group: 'Commercial and mixed' },
  { value: 'Educational', color: '#ec776d', group: 'Institutional and public' },
  { value: 'Health Services', color: '#b92b2b', group: 'Institutional and public' },
  { value: 'Public and Semi-Public', color: '#d9483b', group: 'Institutional and public' },
  { value: 'Government', color: '#8f4d47', group: 'Institutional and public' },
  { value: 'Religious', color: '#c87d74', group: 'Institutional and public' },
  { value: 'Heritage', color: '#b5655c', group: 'Institutional and public' },
  { value: 'Recreational', color: PARK_GREEN, group: 'Parks, green and water' },
  { value: 'Green Areas', color: FOREST_GREEN, group: 'Parks, green and water' },
  { value: 'Water Bodies', color: '#4fb0de', group: 'Parks, green and water' },
  { value: 'Public Utilities', color: '#c89a6b', group: 'Utilities and transport' },
  { value: 'Solid Waste Management', color: '#8d6b4c', group: 'Utilities and transport' },
  { value: 'Traffic Related', color: '#a7adb3', group: 'Utilities and transport' },
  { value: 'Railway', color: '#565b61', group: 'Utilities and transport' },
  { value: 'Vacant Land', color: '#efe7c8', group: 'Other' },
  { value: 'Encroachment', color: '#c2185b', group: 'Other' },
  { value: 'Existing Structure', color: '#f48fb1', group: 'Other' },
  { value: 'Others', color: '#bdbdbd', group: 'Other' },
]

export const LANDUSE_NOT_RECORDED = { label: 'Land use not recorded', missing: true, color: '#ffffff' }
