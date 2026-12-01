export const DSS_COLORS = Object.freeze({
  administrativeStatus: Object.freeze({
    allotted: '#18ced5',
    vacant: '#e18a13',
    other: '#e1c58f',
    unknown: '#aeb6bc',
  }),
  propertyType: Object.freeze({
    'non residential': '#1376d2',
    residential: '#d363d5',
    vacant: '#915609',
    null: '#d7f5ab',
  }),
  classification: Object.freeze({
    residential: '#dddb7a',
    commercial: '#74dadd',
    'group-housing': '#b38134',
    institutional: '#7af2bb',
    'open-space': '#abe570',
    'public-utility': '#e980aa',
    'mixed-use': '#c85e26',
    'non-residential-untyped': '#1376d2',
    'needs-review': '#e1c58f',
    road: '#9aa5ad',
    unclassified: '#d7f5ab',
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
