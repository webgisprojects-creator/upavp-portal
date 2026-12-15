import { PARK_GREEN, NOT_RECORDED_GREY } from './semanticColors.js'
// Same colours as config/dssThemes.js (the map): one meaning, one colour.
export const DSS_COLORS = Object.freeze({
  administrativeStatus: Object.freeze({
    allotted: '#1f6fb2',
    vacant: '#f26b1d',
    other: '#8e5bb0',
    unknown: '#aeb6bc',
  }),
  propertyType: Object.freeze({
    'non residential': '#2f5fc4',
    residential: '#f2c200',
    vacant: '#915609',
    null: NOT_RECORDED_GREY,
  }),
  classification: Object.freeze({
    residential: '#f2c200',
    commercial: '#2f5fc4',
    'group-housing': '#e07b00',
    institutional: '#d9483b',
    'open-space': PARK_GREEN,
    'public-utility': '#8d6b4c',
    'mixed-use': '#00a7b5',
    'non-residential-untyped': '#5e35b1',
    'needs-review': '#f48fb1',
    road: '#9aa5ad',
    unclassified: NOT_RECORDED_GREY,
  }),
})

export function getDssColor(value, domain = 'classification') {
  const key = String(value ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-')
  if (domain === 'administrativeStatus') {
    if (key === 'alloted' || key === 'allotted') return DSS_COLORS.administrativeStatus.allotted
    return DSS_COLORS.administrativeStatus[key] ?? DSS_COLORS.administrativeStatus.unknown
  }
  if (domain === 'propertyType') {
    const propertyKey = key.replaceAll('-', ' ')
    return DSS_COLORS.propertyType[propertyKey] ?? DSS_COLORS.propertyType.null
  }
  return DSS_COLORS.classification[key] ?? DSS_COLORS.classification.unclassified
}

export const DSS_COLOR_STYLE = Object.freeze({
  '--dss-color-vacant': DSS_COLORS.administrativeStatus.vacant,
  '--dss-color-allotted': DSS_COLORS.administrativeStatus.allotted,
  '--dss-color-other': DSS_COLORS.administrativeStatus.other,
  '--dss-color-unknown': DSS_COLORS.administrativeStatus.unknown,
})
