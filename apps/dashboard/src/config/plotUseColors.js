import { PARK_GREEN, GREEN_BELT } from './semanticColors.js'
import { DSS_THEMES } from './dssThemes.js'

// Colours of what a plot is used for (Residential, Commercial...) and of the sub-headings inside each group.
// A sub-heading is a shade of its group's colour. Green is reserved for parks and green belt (config/semanticColors.js): none here.
// The group colours are READ from the Land use colour list (dssThemes.js), not copied: change one there and the chart, the legend and
// the DSS map follow. Only "Use not stated" is its own (the grey of "not recorded" in the charts).
const landUseColor = (key) => DSS_THEMES.landUse.classes.find((item) => item.key === key).color
export const USE_GROUP_COLORS = {
  Residential: landUseColor('residential'),
  'Group housing': landUseColor('group-housing'),
  Commercial: landUseColor('commercial'),
  Institutional: landUseColor('institutional'),
  'Mixed use': landUseColor('mixed-use'),
  'Use not stated': '#9aa3ab',
}

// Sub-headings: ONLY the ones that are a ladder get their own shade. EWS < LIG < MIG < HIG is ordered, so a lighter-to-darker shade means
// something. The other sub-headings (hotel, shops, IT plots...) are NOT ordered and more than about seven colours cannot be told apart on
// a map, so they take the colour of their group; the legend and the chart name them, and a click on their row highlights them on the map.
// "Residential, group not stated" is the group's own colour. plotUseColors.test.js checks that no two of these shades are alike
// (colour distance 15 or more, also when drawn see-through over white as the map draws them).
export const SUB_USE_COLORS = {
  EWS: '#fff6c8',
  LIG: '#ffe566',
  MIG: '#b89000',
  HIG: '#7a5c00',
}

// Public land (not a property: it has no use, it has a kind). Under "Colour by allotment status" the MAP paints it by the rules in
// geoserver/styles/planning/vrindavan_layout_status.sld (made by geoserver/tools/make_plot_styles.mjs): parks and green belt green,
// every other kind one pale grey. The chart and the legend use exactly those colours, so a swatch is what you see on the map.
// plotUseColors.test.js reads that SLD file and fails if the two ever differ.
export const PUBLIC_LAND_COLOR = '#cfd8dc'
export const PUBLIC_LAND_COLORS = {
  Parks: PARK_GREEN,
  'Green belt': GREEN_BELT,
  'Schools, hospitals and community': PUBLIC_LAND_COLOR,
  Utilities: PUBLIC_LAND_COLOR,
  Roads: PUBLIC_LAND_COLOR,
  'Railway land': PUBLIC_LAND_COLOR,
  'Canal and water': PUBLIC_LAND_COLOR,
  'Existing village and encroachment': PUBLIC_LAND_COLOR,
  'Land not yet planned': PUBLIC_LAND_COLOR,
  'Other public land': PUBLIC_LAND_COLOR,
}

export const colorOfUseGroup = (group) => USE_GROUP_COLORS[group] ?? PUBLIC_LAND_COLORS[group] ?? USE_GROUP_COLORS['Use not stated']
export const colorOfSubUse = (sub, group) => SUB_USE_COLORS[sub] ?? colorOfUseGroup(group)
