const sourceKeys = [
  'gid',
  'plot_no_',
  'scheme',
  'sector',
  'category',
  'category_1',
  'landusenam',
  'property_n',
  'uniqueprop',
  'enclavena',
  'enclavenam',
  'property_t',
  'propertyt',
  'status',
  'housing_segment',
  'blockname',
  'main_road_width_m',
  'plot_area_m2',
  'source_area_sq_m',
]

const CATEGORY_LABELS = {
  residential: 'Residential',
  commercial: 'Commercial',
  'group-housing': 'Group Housing',
  institutional: 'Institutional',
  'open-space': 'Open space',
  'public-utility': 'Public utility',
  'mixed-use': 'Mixed use',
  'non-residential-untyped': 'Non-residential (use unresolved)',
  'needs-review': 'Needs classification review',
  'plot-use-not-stated': 'Plot, use not stated',
  'existing-structures': 'Existing structures / encroachment',
  road: 'Road inside the layout',
  unclassified: 'Not recorded / other',
}

const PROPERTY_FORM_LABELS = {
  'group-housing-parcel': 'Group Housing land parcel',
  'commercial-plot': 'Commercial plot',
  'shop-parcel': 'Shop / retail parcel',
  'institutional-parcel': 'Institutional parcel',
  'open-space-parcel': 'Open-space parcel',
  'public-utility-parcel': 'Public-utility parcel',
  'mixed-use-parcel': 'Mixed-use parcel',
  'house-parcel': 'House parcel',
  'flat-or-apartment-unit': 'Flat / apartment (source label only)',
  'residential-plot': 'Residential plot',
  'residential-parcel': 'Residential parcel',
  'non-residential-parcel': 'Non-residential parcel (use unresolved)',
  'unknown-parcel': 'Unclassified parcel',
}

function rawText(value) {
  return value == null ? null : String(value)
}

function normalized(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
}

function classifyAdministrativeStatus(value) {
  const key = normalized(value)
  if (!key) return { key: 'unknown', label: 'Unknown / blank' }
  if (key === 'vacant') return { key: 'vacant', label: 'Vacant' }
  if (key === 'alloted' || key === 'allotted') return { key: 'allotted', label: 'Allotted' }
  return { key: 'other', label: `Other status: ${String(value).trim()}` }
}

function propertyTypeKey(value) {
  const key = normalized(value)
  if (key === 'residential') return 'residential'
  if (key === 'non residential') return 'non-residential'
  if (key === 'vacant') return 'vacant-class'
  if (key === 'park') return 'open-space'
  if (key === 'others' || key === 'other') return 'other'
  return key ? `source:${key}` : null
}

function categoryKey(value) {
  const text = normalized(value)
  if (!text) return null
  if (text.includes('group housing')) return 'group-housing'
  if (text.includes('mixed land use')) return 'mixed-use'
  if (/encro|existing (structure|abadi)|old structure|\babadi\b|^village\b/.test(text)) return 'existing-structures'
  if (/\b(school|educational|institution|institutional|ins|nursing home|health cent(er|re)|hospital|college|community (centre|center|hall)|police)\b/.test(text)) {
    return 'institutional'
  }
  if (/\b(shop|shopping|kiosk|mall|commercial|vegetable plots?|hotel|it plots?)\b/.test(text) || text.includes('l.s.c')) {
    return 'commercial'
  }
  // a road drawn among the plots is public land, not a plot and not a park
  if (/^(road|roads|street)$/.test(text)) return 'road'
  if (/\b(park|green belt|green area|forest|pond|canal|irrigation gul|water body|water bodies|play ?ground)\b/.test(text)) {
    return 'open-space'
  }
  if (/\b(oht|over head tank|tubewell|tw|ess|sub station|power house|public utility|utility|utilities|toilet|kuda ghar|tower|graveyard|bus station|parking)\b/.test(text)) {
    return 'public-utility'
  }
  // house types such as "EWS 30/40 TYPE", "31/63 TYPE HOUSE", "16 No.EWS 18/40 Type", "3BHK"
  if (/\b(house|houses|housre|housing|residential|ews|e\.w\.s\.?|lig|l\.i\.g\.?|mig|hig|\dbhk)(?![a-z])/.test(text) || /\d+\/\d+ type|type \d+\/\d+/.test(text)) {
    return 'residential'
  }
  // a plot or plot size with no word about its use
  if (/\bplots?\b/.test(text)) return 'plot-use-not-stated'
  return null
}

function propertyClassification(propertyT, propertyt) {
  const firstKey = propertyTypeKey(propertyT)
  const secondKey = propertyTypeKey(propertyt)
  const hasBoth = Boolean(firstKey && secondKey)
  const conflict = hasBoth && firstKey !== secondKey

  if (conflict) {
    return {
      conflict,
      key: 'needs-review',
      label: `Needs review (${String(propertyT).trim()} / ${String(propertyt).trim()})`,
      populatedCount: 2,
    }
  }

  const key = firstKey ?? secondKey
  const label = key === 'residential'
    ? 'Residential'
    : key === 'non-residential'
      ? 'Non Residential'
      : key === 'vacant-class'
        ? 'Vacant (source classification)'
        : key === 'open-space'
          ? 'Park / open space'
          : key === 'other'
            ? 'Other'
            : key?.startsWith('source:')
              ? String(propertyT ?? propertyt).trim()
              : 'Unclassified'

  return {
    conflict: false,
    key: key ?? 'unclassified',
    label,
    populatedCount: Number(Boolean(firstKey)) + Number(Boolean(secondKey)),
  }
}

function chooseMainCategory({ categories, types, hasTypeConflict }) {
  // "Plot" says nothing about the use: a specific category or the property type decides; only without both is it "use not stated"
  const specific = categories.filter((key) => key !== 'plot-use-not-stated')
  if (categories.length && !specific.length && !hasTypeConflict) {
    if (types.includes('residential')) return { key: 'residential' }
    if (types.includes('non-residential')) return { key: 'non-residential-untyped' }
    if (types.includes('open-space')) return { key: 'open-space' }
    return { key: 'plot-use-not-stated' }
  }
  const unique = [...new Set(specific)]
  if (unique.length > 1) {
    return { key: 'needs-review', conflict: 'category and category_1 describe different use types.' }
  }
  if (unique.length === 1) {
    const key = unique[0]
    if (hasTypeConflict && key !== 'group-housing') {
      return { key: 'needs-review', conflict: 'property_t and propertyt disagree; the detailed category is retained as evidence only.' }
    }
    return { key }
  }

  if (hasTypeConflict) {
    return { key: 'needs-review', conflict: 'property_t and propertyt disagree.' }
  }

  const [first, second] = types
  const typeKey = first ?? second
  if (typeKey === 'residential') return { key: 'residential' }
  if (typeKey === 'non-residential') return { key: 'non-residential-untyped' }
  if (typeKey === 'open-space') return { key: 'open-space' }
  return { key: 'unclassified' }
}

function choosePropertyForm(mainCategory, values) {
  const text = values.map(normalized).filter(Boolean).join(' ')
  const key = mainCategory.key
  if (key === 'group-housing') return 'group-housing-parcel'
  if (key === 'commercial') {
    return /\b(shop|shopping|kiosk|mall)\b/.test(text) ? 'shop-parcel' : 'commercial-plot'
  }
  if (key === 'institutional') return 'institutional-parcel'
  if (key === 'open-space') return 'open-space-parcel'
  if (key === 'public-utility') return 'public-utility-parcel'
  if (key === 'mixed-use') return 'mixed-use-parcel'
  if (key === 'needs-review') return 'unknown-parcel'
  if (key === 'non-residential-untyped') return 'non-residential-parcel'
  if (/\b(flat|apartment)\b/.test(text)) return 'flat-or-apartment-unit'
  if (key === 'residential' && /\bhouse\b/.test(text)) return 'house-parcel'
  if (key === 'residential' && /\bplot\b/.test(text)) return 'residential-plot'
  if (key === 'residential') return 'residential-parcel'
  return 'unknown-parcel'
}

function asArea(value) {
  if (value == null || value === '') return null
  const area = Number(value)
  return Number.isFinite(area) && area >= 0 ? area : null
}

export function classifyLayoutRecord(row) {
  const sourceValues = Object.fromEntries(sourceKeys.map((key) => [key, rawText(row[key])]))
  const propertyTypes = [row.property_t, row.propertyt]
  const propertyTypeKeys = propertyTypes.map(propertyTypeKey)
  const property = propertyClassification(row.property_t, row.propertyt)
  const categoryValues = [row.category, row.category_1]
  const categories = categoryValues.map(categoryKey).filter(Boolean)
  const mainCategory = chooseMainCategory({
    categories,
    types: propertyTypeKeys,
    hasTypeConflict: property.conflict,
  })
  const conflictReasons = []

  if (property.conflict) {
    conflictReasons.push(
      `property_t "${String(row.property_t).trim()}" conflicts with propertyt "${String(row.propertyt).trim()}".`,
    )
  }
  if (mainCategory.conflict) conflictReasons.push(mainCategory.conflict)

  const categoryKeyValue = mainCategory.key
  const propertyFormKey = choosePropertyForm(mainCategory, categoryValues)
  const onlyOnePropertyType = property.populatedCount === 1
  const classificationStatus = property.conflict || mainCategory.conflict
    ? 'needs-review'
    : categoryKeyValue === 'unclassified'
      ? 'unclassified'
      : onlyOnePropertyType && categories.length === 0
        ? 'partial'
        : categoryKeyValue === 'non-residential-untyped'
          ? 'needs-review'
          : 'classified'
  const evidence = Object.entries(sourceValues)
    .filter(([, value]) => value != null && value.trim() !== '')
    .map(([key, value]) => `${key}=${value}`)
    .join('; ')
  const mainCategoryLabel = CATEGORY_LABELS[categoryKeyValue] ?? CATEGORY_LABELS.unclassified
  const propertyFormLabel = PROPERTY_FORM_LABELS[propertyFormKey] ?? PROPERTY_FORM_LABELS['unknown-parcel']
  const administrativeStatus = classifyAdministrativeStatus(row.status)

  return {
    gisParcelId: sourceValues.gid,
    propertyNumber: sourceValues.plot_no_,
    scheme: sourceValues.scheme,
    sector: sourceValues.sector,
    gisPropertyClassification: property.label,
    registeredPropertyCategory: null,
    plannedLandUse: sourceValues.landusenam,
    mainCategory: { key: categoryKeyValue, label: mainCategoryLabel },
    propertyForm: { key: propertyFormKey, label: propertyFormLabel },
    recordLevel: 'parcel',
    administrativeStatus,
    physicalStatus: 'Unknown',
    sourceAreaSqM: asArea(row.source_area_sq_m),
    matchingMethod: 'GIS-only; no verified PEMS relation',
    matchStatus: 'not-evaluated',
    classificationStatus,
    classificationEvidence: evidence || 'No classification source values are available.',
    conflictReason: conflictReasons.join(' ') || null,
    sourceValues,
    mapColorKey: administrativeStatus.key,
  }
}
