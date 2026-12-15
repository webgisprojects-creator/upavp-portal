import { LAND_USE_LABEL, PROPERTY_TYPE_LABEL } from './fieldNames.js'
import { PARK_GREEN, GREEN_BELT, greenOfNature } from './semanticColors.js'
// How the selected plots are coloured on the DSS map. The map and its legend both read this list.
// One strong colour per meaning; grey always means "not recorded". Green belongs to parks and green belt only (semanticColors.js),
// so the payment scale runs red to blue, not red to green.
export const DSS_THEMES = {
  landUse: {
    label: LAND_USE_LABEL,
    property: 'landUse',
    classes: [
      { key: 'residential', label: 'Residential', color: '#f2c200' },
      { key: 'group-housing', label: 'Group housing', color: '#e07b00' },
      { key: 'commercial', label: 'Commercial', color: '#2f5fc4' },
      { key: 'institutional', label: 'Institutional', color: '#d9483b' },
      { key: 'open-space', label: 'Parks and open space', color: PARK_GREEN },
      { key: 'public-utility', label: 'Public utility', color: '#8d6b4c' },
      { key: 'mixed-use', label: 'Mixed use', color: '#00a7b5' },
      { key: 'non-residential-untyped', label: 'Non-residential, use not stated', color: '#5e35b1' },
      { key: 'plot-use-not-stated', label: 'Plot, use not stated', color: '#b39ddb' },
      { key: 'existing-structures', label: 'Existing structures / encroachment', color: '#c2185b' },
      { key: 'road', label: 'Road inside the layout', color: '#9aa5ad' },
      { key: 'needs-review', label: 'Records disagree', color: '#f48fb1' },
      { key: 'unclassified', label: 'Land use not recorded', color: '#ffffff', missing: true },
    ],
  },
  status: {
    label: 'Allotment status',
    property: 'status',
    classes: [
      { key: 'vacant', label: 'Vacant', color: '#f26b1d' },
      { key: 'allotted', label: 'Allotted', color: '#1f6fb2' },
      { key: 'other', label: 'Other status', color: '#8e5bb0' },
      { key: 'unknown', label: 'Status not recorded', color: '#ffffff', missing: true },
    ],
  },
  propertyType: {
    label: PROPERTY_TYPE_LABEL,
    property: 'property_t',
    classes: [
      { key: 'residential', label: 'Residential', color: '#f2c200' },
      { key: 'non residential', label: 'Non-residential', color: '#2f5fc4' },
      { key: 'vacant', label: 'Vacant', color: '#f26b1d' },
      // public land: drawn to tell it apart, never counted as property (the database column counts_as_property)
      { key: 'park', label: 'Park and open space', color: PARK_GREEN, publicLand: true },
      { key: 'green-belt', label: 'Green belt', color: GREEN_BELT, publicLand: true },
      { key: 'institutional', label: 'Institutional and community', color: '#d9483b', publicLand: true },
      { key: 'public-utility', label: 'Utility and services', color: '#8d6b4c', publicLand: true },
      { key: 'road', label: 'Road inside the layout', color: '#9aa5ad', publicLand: true },
      { key: 'railway-land', label: 'Railway land', color: '#4b5563', publicLand: true },
      { key: 'water', label: 'Canal and water', color: '#4fb0de', publicLand: true },
      { key: 'village', label: 'Existing village / encroachment', color: '#c2185b', publicLand: true },
      { key: 'reserved', label: 'Land not yet planned', color: '#cdbfa6', publicLand: true },
      { key: 'other', label: 'Other', color: '#8e5bb0' },
      { key: 'unknown', label: 'Type not recorded', color: '#ffffff', missing: true },
    ],
  },
  payment: {
    label: 'Payment',
    property: 'paymentStatus',
    classes: [
      { key: 'no-payment', label: 'No payment', color: '#c62828' },
      { key: 'above-0-up-to-25', label: 'Up to 25%', color: '#ef6c00' },
      { key: 'above-25-up-to-50', label: '25% to 50%', color: '#f9a825' },
      { key: 'above-50-up-to-75', label: '50% to 75%', color: '#4fc3f7' },
      { key: 'above-75-below-100', label: '75% to below 100%', color: '#1e88e5' },
      { key: 'fully-paid', label: 'Fully paid', color: '#0d47a1' },
      { key: 'excess-payment', label: 'Paid above cost', color: '#6a3fa0' },
      { key: 'unavailable', label: 'Payment not recorded', color: '#ffffff', missing: true },
    ],
  },
}

// the class a plot's value belongs to
// `nature` is the plot's nature from the database (rules in lucknow.category_nature): a park, a green belt, a school, a transformer or
// a road is not "type not recorded", it is public land, not a property for sale.
const NATURE_KEY = { park: 'park', 'green-belt': 'green-belt', institutional: 'institutional', utility: 'public-utility', road: 'road', 'railway-land': 'railway-land', water: 'water', village: 'village', reserved: 'reserved' }

export function themeKey(themeId, value, nature) {
  const text = String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (themeId === 'landUse') return DSS_THEMES.landUse.classes.some(({ key }) => key === text) ? text : 'unclassified'
  if (themeId === 'status') {
    if (!text) return 'unknown'
    if (text === 'alloted' || text === 'allotted') return 'allotted'
    return text === 'vacant' ? 'vacant' : 'other'
  }
  if (themeId === 'propertyType') {
    if (NATURE_KEY[nature]) return NATURE_KEY[nature] // public land is its own class even when a property type was typed in
    if (!text || text === 'null') return 'unknown'
    return ['residential', 'non residential', 'vacant'].includes(text) ? text : 'other'
  }
  return DSS_THEMES.payment.classes.some(({ key }) => key === text) ? text : 'unavailable'
}

export function themeColor(themeId, value, nature) {
  const green = greenOfNature(nature)
  if (green) return green
  const key = themeKey(themeId, value, nature)
  return DSS_THEMES[themeId].classes.find((item) => item.key === key).color
}

// parks and green belt are drawn green under EVERY colouring (themeClass above), so every legend names them
const GREEN_CLASSES = DSS_THEMES.propertyType.classes.filter(({ key }) => key === 'park' || key === 'green-belt')
export function greenLegendClasses(themeId) {
  const used = new Set((DSS_THEMES[themeId]?.classes ?? []).map(({ color }) => color.toLowerCase()))
  return GREEN_CLASSES.filter(({ color }) => !used.has(color.toLowerCase())) // a theme that already has that green names it itself
}

export const MISSING_LINE = '#37474f'

export function themeClass(themeId, value, nature) {
  const green = greenOfNature(nature)
  if (green) return { key: nature, label: nature === 'park' ? 'Park and open space' : 'Green belt', color: green, publicLand: true } // green under every colouring
  const key = themeKey(themeId, value, nature)
  return DSS_THEMES[themeId].classes.find((item) => item.key === key)
}

// charts sit on white or on dark panels: "not recorded" is a mid grey there
export function themeChartColor(themeId, value) {
  const item = themeClass(themeId, value)
  return item.missing ? '#9aa3ab' : item.color
}
