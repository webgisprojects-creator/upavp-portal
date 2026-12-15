import {
  DEFAULT_DSS_ANALYSIS_ID,
  getDssAnalysis,
  getPublicDssAnalyses,
} from '../config/dssAnalyses.js'
import { classifyLayoutRecord } from './dss.classification.js'
import { derivePlotCategory } from '../utils/plotUse.js'

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 })
}

const STATUS_OPTIONS = [
  { key: 'allotted', label: 'Allotted' },
  { key: 'vacant', label: 'Vacant' },
  { key: 'other', label: 'Other status' },
  { key: 'unknown', label: 'Status not recorded' },
]

export const SOURCE_VALUE_BLANK = '__DSS_SOURCE_BLANK__'

const SOURCE_FILTER_FIELDS = {
  sourceCategory: 'category',
  sourceCategory1: 'category_1',
  sourceLandUse: 'landusenam',
  sourcePropertyT: 'property_t',
  sourcePropertyCo: 'propertyco',
  sourceHousingSegment: 'housing_group', // housing_segment (EWS / LIG / MIG / HIG) plus "Group Housing", worked out per plot in toPreparedRows
  fieldRemark: 'field_remark', // the field team's inspection remark of the plot (db/field-remarks.sql), "No field remark" when it has none
  hasFieldRemark: 'has_remark_flag', // Yes / No: the plot has a field remark at all
  disputeReported: 'dispute_flag', // Yes / No
  layoutMismatchReported: 'layout_mismatch_flag', // Yes / No
  categoryGroup: 'category_group', // derived per plot (utils/plotUse.js), not a database column
  categoryType: 'category_type',
  finish: 'finish',
  sourceRoadWidth: 'main_road_width_m',
  sourceBlock: 'blockname',
  sourceStatus: 'status',
}

const FILTER_OPTION_ORDER = [
  'scheme',
  'sector',
  'mainCategory',
  'sourcePropertyT',
  'administrativeStatus',
  'sourceAreaSqM',
  'sourceCategory',
  'sourceCategory1',
  'sourceLandUse',
  'sourcePropertyCo',
  'sourceHousingSegment',
  'fieldRemark',
  'hasFieldRemark',
  'disputeReported',
  'layoutMismatchReported',
  'categoryGroup',
  'categoryType',
  'finish',
  'sourceRoadWidth',
  'sourceBlock',
  'paymentStatus',
  'paymentRangeBy',
  'paymentRangeMin',
  'paymentRangeMax',
]
const PAYMENT_STATUS_ORDER = [
  'no-payment',
  'above-0-up-to-25',
  'above-25-up-to-50',
  'above-50-up-to-75',
  'above-75-below-100',
  'fully-paid',
  'excess-payment',
  'unavailable',
]

const MAIN_CATEGORY_KEYS = new Set([
  'residential',
  'commercial',
  'group-housing',
  'institutional',
  'open-space',
  'public-utility',
  'mixed-use',
  'non-residential-untyped',
  'needs-review',
  'plot-use-not-stated',
  'existing-structures',
  'road',
  'unclassified',
])

const CLASSIFICATION_STATUSES = new Set(['classified', 'partial', 'needs-review', 'unclassified'])
const PAYMENT_STATUSES = new Set([
  'no-payment',
  'above-0-up-to-25',
  'above-25-up-to-50',
  'above-50-up-to-75',
  'above-75-below-100',
  'fully-paid',
  'excess-payment',
  'unavailable',
  'custom',
])
const PAYMENT_RANGE_MODES = new Set([
  'paidPercentage',
  'remainingPercentage',
  'paidAmount',
  'remainingAmount',
])
const CLASSIFICATION_STATUS_LABELS = {
  classified: 'Classified',
  partial: 'Partial source values',
  'needs-review': 'Needs review',
  unclassified: 'Unclassified',
}
const PROPERTY_FORMS = new Set([
  'group-housing-parcel',
  'commercial-plot',
  'shop-parcel',
  'institutional-parcel',
  'open-space-parcel',
  'public-utility-parcel',
  'mixed-use-parcel',
  'house-parcel',
  'flat-or-apartment-unit',
  'residential-plot',
  'residential-parcel',
  'non-residential-parcel',
  'unknown-parcel',
])
const FILTER_KEYS = new Set([
  'scheme',
  'sector',
  'administrativeStatus',
  'mainCategory',
  'propertyForm',
  'classificationStatus',
  'sourceAreaSqM',
  'paymentStatus',
  'paymentRangeBy',
  'paymentRangeMin',
  'paymentRangeMax',
  ...Object.keys(SOURCE_FILTER_FIELDS),
])

function assertObject(value, label) {
  if (value == null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw badRequest(`${label} must be an object.`)
  }
  return value
}

function normalizeTextFilter(value, label) {
  if (value == null || value === '') return null
  if (typeof value !== 'string' || value.trim().length > 256) {
    throw badRequest(`${label} must be a string of 256 characters or fewer.`)
  }
  return value.trim() || null
}

function normalizeSourceValueFilter(value, label) {
  if (value == null || value === '') return null
  if (typeof value !== 'string' || value.length > 2048) {
    throw badRequest(`${label} must be a source-column value of 2048 characters or fewer.`)
  }
  return value
}

function normalizeNumericFilter(value, label) {
  if (value == null || value === '') return null
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) {
    throw badRequest(`${label} must be a finite non-negative number.`)
  }
  return number
}

function normalizePaymentBound(value, label) {
  if (value == null || value === '') return null
  const number = Number(value)
  if (!Number.isFinite(number)) {
    throw badRequest(`${label} must be a finite number.`)
  }
  return number
}

function normalizeFilters(value) {
  const input = assertObject(value, 'filters')
  for (const key of Object.keys(input)) {
    if (!FILTER_KEYS.has(key)) throw badRequest(`Unsupported DSS filter: ${key}.`)
  }

  const filters = {
    scheme: normalizeSourceValueFilter(input.scheme, 'scheme'),
    sector: normalizeSourceValueFilter(input.sector, 'sector'),
    administrativeStatus: normalizeTextFilter(input.administrativeStatus, 'administrativeStatus'),
    mainCategory: normalizeTextFilter(input.mainCategory, 'mainCategory'),
    propertyForm: normalizeTextFilter(input.propertyForm, 'propertyForm'),
    classificationStatus: normalizeTextFilter(input.classificationStatus, 'classificationStatus'),
    paymentStatus: normalizeTextFilter(input.paymentStatus, 'paymentStatus'),
    paymentRangeBy: normalizeTextFilter(input.paymentRangeBy, 'paymentRangeBy'),
    paymentRangeMin: normalizePaymentBound(input.paymentRangeMin, 'paymentRangeMin'),
    paymentRangeMax: normalizePaymentBound(input.paymentRangeMax, 'paymentRangeMax'),
    sourceAreaSqM: input.sourceAreaSqM === SOURCE_VALUE_BLANK
      ? SOURCE_VALUE_BLANK
      : normalizeNumericFilter(input.sourceAreaSqM, 'sourceAreaSqM'),
    ...Object.fromEntries(
      Object.entries(SOURCE_FILTER_FIELDS)
        .map(([filterKey]) => [filterKey, normalizeSourceValueFilter(input[filterKey], filterKey)]),
    ),
  }

  if (filters.administrativeStatus && !STATUS_OPTIONS.some(({ key }) => key === filters.administrativeStatus)) {
    throw badRequest('Unsupported administrativeStatus filter.')
  }
  if (filters.mainCategory && !MAIN_CATEGORY_KEYS.has(filters.mainCategory)) {
    throw badRequest('Unsupported mainCategory filter.')
  }
  if (filters.propertyForm && !PROPERTY_FORMS.has(filters.propertyForm)) {
    throw badRequest('Unsupported propertyForm filter.')
  }
  if (filters.classificationStatus && !CLASSIFICATION_STATUSES.has(filters.classificationStatus)) {
    throw badRequest('Unsupported classificationStatus filter.')
  }
  if (filters.paymentStatus && !PAYMENT_STATUSES.has(filters.paymentStatus)) {
    throw badRequest('Unsupported paymentStatus filter.')
  }
  if (filters.paymentRangeBy && !PAYMENT_RANGE_MODES.has(filters.paymentRangeBy)) {
    throw badRequest('Unsupported paymentRangeBy filter.')
  }
  if (filters.paymentStatus === 'custom') {
    if (!filters.paymentRangeBy || filters.paymentRangeMin == null || filters.paymentRangeMax == null) {
      throw badRequest('Custom payment ranges require a range type, minimum and maximum.')
    }
    if (filters.paymentRangeMin > filters.paymentRangeMax) {
      throw badRequest('paymentRangeMin must be less than or equal to paymentRangeMax.')
    }
  }
  return filters
}

function normalizePage(value, label, defaultValue, maximum) {
  if (value == null) return defaultValue
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
    throw badRequest(`${label} must be an integer between 1 and ${maximum}.`)
  }
  return number
}

function toPreparedRows(rawRows) {
  return rawRows.map((record) => {
    // category group / type / finish are worked out here, once per plot, from the category text and land use
    const derived = derivePlotCategory(record)
    // the Housing group list: EWS / LIG / MIG / HIG as recorded, and the Group Housing plots, which have no housing segment (128 plots)
    const raw = { ...record, ...derived, field_remark: record.field_remark_label || 'No field remark', has_remark_flag: record.field_remark_label ? 'Yes' : 'No', dispute_flag: record.dispute_reported === 'true' ? 'Yes' : 'No', layout_mismatch_flag: record.layout_mismatch_reported === 'true' ? 'Yes' : 'No', housing_group: record.housing_segment || (derived.category_group === 'Group housing' ? 'Group Housing' : null) }
    const classification = classifyLayoutRecord(raw)
    // lucknow.category_nature decides, per plot, what is public land: drawn and listed, never counted as property
    classification.countsAsProperty = raw.counts_as_property !== 'false'
    classification.nature = raw.nature ?? null
    return { raw, classification }
  })
}

// the plots that are counted: public land is left out of every figure about allotment, payment, records and status
const propertyRows = (rows) => rows.filter(({ classification }) => classification.countsAsProperty)

const ROAD_WIDTH_BANDS = [ // the lower width of a group is included, the upper one is not
  { value: '<9', label: 'Below 9 m' },
  { value: '9..12', label: '9 to under 12 m' },
  { value: '12..18', label: '12 to under 18 m' },
  { value: '18..24', label: '18 to under 24 m' },
  { value: '>=24', label: '24 m and above' },
]

function parseMeasuredRange(value) {
  let match = /^(>=|<)(\d+(?:\.\d+)?)$/.exec(value)
  if (match) return match[1] === '>=' ? { min: Number(match[2]), max: null } : { min: null, max: Number(match[2]) }
  match = /^(\d+(?:\.\d+)?)\.\.(\d+(?:\.\d+)?)$/.exec(value)
  return match ? { min: Number(match[1]), max: Number(match[2]) } : null
}

function matchesSourceValue(actual, selected) {
  if (selected == null) return true
  if (selected === SOURCE_VALUE_BLANK) return actual == null || actual === ''
  // a measured number (road width): ">=24" at least, "<9" under, "9..12" at least 9 and under 12
  const range = typeof selected === 'string' ? parseMeasuredRange(selected) : null
  if (range) {
    if (actual == null || String(actual).trim() === '') return false
    const value = Number(actual)
    return (range.min == null || value >= range.min) && (range.max == null || value < range.max)
  }
  return String(actual ?? '') === selected
}

function parseAmount(value) {
  if (value == null || value === '') return null
  const normalized = String(value).trim().replace(/[₹,\s]/g, '')
  if (!normalized) return null
  const amount = Number(normalized)
  return Number.isFinite(amount) ? amount : null
}

function getPaymentDetails(raw) {
  const propertyCost = parseAmount(raw.propertyco)
  const paidAmount = parseAmount(raw.paidamount)
  const available = propertyCost != null && propertyCost > 0 && paidAmount != null
  const paidPercentage = available ? paidAmount / propertyCost * 100 : null
  return {
    propertyCost,
    paidAmount,
    paidPercentage,
    remainingPercentage: available ? 100 - paidPercentage : null,
    remainingAmount: available ? propertyCost - paidAmount : null,
    pendingAmount: available ? propertyCost - paidAmount : null,
  }
}

function getPaymentStatus(details) {
  const { propertyCost, paidAmount, paidPercentage } = details
  if (propertyCost == null || propertyCost <= 0 || paidAmount == null || paidAmount < 0) return 'unavailable'
  if (paidAmount === 0) return 'no-payment'
  if (paidAmount > propertyCost) return 'excess-payment'
  if (paidAmount === propertyCost) return 'fully-paid'
  if (paidPercentage <= 25) return 'above-0-up-to-25'
  if (paidPercentage <= 50) return 'above-25-up-to-50'
  if (paidPercentage <= 75) return 'above-50-up-to-75'
  return 'above-75-below-100'
}

function matchesPaymentFilter(raw, filters) {
  if (!filters.paymentStatus) return true
  const details = getPaymentDetails(raw)
  if (filters.paymentStatus === 'custom') {
    if (details.propertyCost == null || details.propertyCost <= 0 || details.paidAmount == null) return false
    const rangeValues = {
      paidPercentage: details.paidPercentage,
      remainingPercentage: details.remainingPercentage,
      paidAmount: details.paidAmount,
      remainingAmount: details.remainingAmount,
    }
    const value = rangeValues[filters.paymentRangeBy]
    return value != null && value >= filters.paymentRangeMin && value <= filters.paymentRangeMax
  }
  return getPaymentStatus(details) === filters.paymentStatus
}

function matchesConfiguredCondition(row, condition) {
  if (condition.operator === 'all') return true
  if (Array.isArray(condition.allOf)) {
    return condition.allOf.every((item) => matchesConfiguredCondition(row, item))
  }
  if (Array.isArray(condition.anyOf)) {
    return condition.anyOf.some((item) => matchesConfiguredCondition(row, item))
  }
  if (!['equals', 'gte', 'gt'].includes(condition.operator) || typeof condition.path !== 'string') {
    throw new Error('DSS analysis contains an unsupported classification condition.')
  }
  const actual = condition.path.split('.').reduce((value, key) => value?.[key], row)
  if (condition.operator === 'equals') return actual === condition.value
  // gte / gt compare a measured number (road width, plot area); a missing value never matches
  const measured = actual == null || String(actual).trim() === '' ? NaN : Number(actual)
  return condition.operator === 'gte' ? measured >= condition.value : measured > condition.value
}

function matchesFilters(row, filters) {
  const classification = row.classification
  const area = classification.sourceAreaSqM

  const matchesSourceFields = Object.entries(SOURCE_FILTER_FIELDS).every(([filterKey, sourceField]) => {
    return matchesSourceValue(row.raw[sourceField], filters[filterKey])
  })

  return matchesSourceValue(row.raw.scheme, filters.scheme) &&
    matchesSourceValue(row.raw.sector, filters.sector) &&
    (!filters.administrativeStatus || classification.administrativeStatus.key === filters.administrativeStatus) &&
    (!filters.mainCategory || classification.mainCategory.key === filters.mainCategory) &&
    (!filters.propertyForm || classification.propertyForm.key === filters.propertyForm) &&
    (!filters.classificationStatus || classification.classificationStatus === filters.classificationStatus) &&
    matchesPaymentFilter(row.raw, filters) &&
    matchesSourceFields &&
    (filters.sourceAreaSqM == null ||
      (filters.sourceAreaSqM === SOURCE_VALUE_BLANK ? area == null : area === filters.sourceAreaSqM))
}

function numberOrNull(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function storedAreaOrNull(value) {
  if (value == null || value === '') return null
  const text = String(value).trim()
  if (!/^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)$/.test(text)) return null
  return numberOrNull(text)
}

function toReportRecord(row) {
  const { raw, classification } = row
  return {
    ...classification,
    ...getPaymentDetails(raw),
    sourceValues: {
      ...classification.sourceValues,
      field_remark: raw.field_remark_label ?? null, // the field team's inspection remark (a note, not a legal status)
      field_remark_text: raw.field_remark_raw ?? null,
      field_remark_points: raw.field_remark_points ?? null,
      field_remark_code: raw.field_remark_code ?? null,
      housing_group: raw.housing_group, // EWS / LIG / MIG / HIG / Group Housing: the same value the Housing group filter uses
      propertyco: raw.propertyco,
      paidamount: raw.paidamount,
      area: raw.area,
      area_sq_m: raw.area_sq_m,
    },
    plotNumber: raw.plot_no_ == null ? null : String(raw.plot_no_),
    scheme: raw.scheme == null ? null : String(raw.scheme),
    sector: raw.sector == null ? null : String(raw.sector),
    registeredPropertyCategory: null,
    pemsPropertyId: null,
  }
}

function toMapFeatureProperties(row, analysis) {
  const report = toReportRecord(row)
  const colorKey = analysis.mapColorBy === 'administrativeStatus'
    ? report.administrativeStatus.key
    : report.mainCategory.key
  const {
    sourceValues,
    mainCategory,
    propertyForm,
    administrativeStatus,
    ...reportValues
  } = report
  return {
    ...reportValues,
    ...sourceValues,
    mainCategory: mainCategory.label,
    propertyForm: propertyForm.label,
    administrativeStatus: administrativeStatus.label,
    mapColorKey: colorKey,
    mapColorDomain: analysis.mapColorBy === 'administrativeStatus'
      ? 'administrativeStatus'
      : 'classification',
  }
}

// the plot's own measured area (db/road-access.sql), in square metres; a plot without one adds nothing
function plotAreaM2(row) {
  const area = Number(row.raw.plot_area_m2)
  return Number.isFinite(area) && area > 0 ? area : 0
}

function countBy(rows, getKey, getLabel, makeSelection = () => ({})) {
  const groups = new Map()
  for (const row of rows) {
    const key = getKey(row)
    const current = groups.get(key) ?? { key, label: getLabel(row), count: 0, areaM2: 0, selection: makeSelection(row) }
    current.count += 1
    current.areaM2 += plotAreaM2(row)
    groups.set(key, current)
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, undefined, { numeric: true }))
}

function sourceOptionLabel(value) {
  if (value === SOURCE_VALUE_BLANK) return 'Not recorded'
  const text = String(value)
  return text.trim() === text ? text : JSON.stringify(text)
}

function buildSourceValueGroups(rows, sourceField, filterKey, getColorKey = () => filterKey) {
  const groups = new Map()
  for (const row of rows) {
    const rawValue = row.raw[sourceField]
    const key = rawValue == null || rawValue === '' ? SOURCE_VALUE_BLANK : String(rawValue)
    const group = groups.get(key) ?? {
      key,
      label: sourceOptionLabel(key),
      count: 0,
      areaM2: 0,
      selection: { [filterKey]: key },
      colorKey: getColorKey(row),
    }
    group.count += 1
    group.areaM2 += plotAreaM2(row)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, undefined, { numeric: true }))
}

function buildCharts(rows, analysis) {
  const chartDefinitions = {
    mainCategory: {
      title: 'Land use (As per Layout)',
      type: 'bar',
      groups: countBy(
        rows,
        ({ classification }) => classification.mainCategory.key,
        ({ classification }) => classification.mainCategory.label,
        ({ classification }) => ({ mainCategory: classification.mainCategory.key }),
      ),
    },
    administrativeStatus: {
      title: 'Allotment status',
      type: 'donut',
      // every selected plot, public land too (parks, schools, roads...): the right panel adds up to the same total as the table. The cards on top show the split.
      groups: buildSourceValueGroups(rows, 'status', 'sourceStatus', ({ classification }) => (
        classification.administrativeStatus.key
      )),
    },
    fieldRemark: {
      title: 'Field remark (unverified inspection note)',
      type: 'bar',
      groups: buildSourceValueGroups(rows.filter(({ raw }) => raw.field_remark_code), 'field_remark', 'fieldRemark'), // only plots that have one; hidden when none
    },
    fieldRemarkStatus: {
      title: 'Allotment status of the field-inspected plots',
      type: 'donut',
      // the plots that have a remark, by their allotment status: a click keeps the status AND "has a remark"
      groups: buildSourceValueGroups(rows.filter(({ raw }) => raw.field_remark_code), 'status', 'sourceStatus', ({ classification }) => classification.administrativeStatus.key)
        .map((group) => ({ ...group, selection: { ...group.selection, hasFieldRemark: 'Yes' } })),
    },
    sector: {
      title: 'Plots by sector',
      type: 'bar',
      groups: ascending(buildSourceValueGroups(rows, 'sector', 'sector').map((group) => ({ ...group, value: group.key }))),
    },
    block: {
      title: 'Plots by block',
      type: 'bar',
      groups: ascending(buildSourceValueGroups(rows, 'blockname', 'sourceBlock').map((group) => ({ ...group, value: group.key }))),
    },
    propertyForm: {
      title: 'Property form',
      type: 'bar',
      groups: countBy(
        rows,
        ({ classification }) => classification.propertyForm.key,
        ({ classification }) => classification.propertyForm.label,
        ({ classification }) => ({ propertyForm: classification.propertyForm.key }),
      ),
    },
  }

  return analysis.chartGroups
    .map((key) => {
      const chart = chartDefinitions[key]
      if (!chart) throw new Error(`DSS analysis references unsupported chart group: ${key}.`)
      // every group also carries its area in hectares, so the same chart can be read as plots or as land
      const groups = chart.groups.map(({ areaM2, ...group }) => ({ ...group, areaHa: Math.round((areaM2 ?? 0) / 1000) / 10 }))
      return { id: key, ...chart, groups, type: analysis.chartTypes[key] ?? chart.type, defaultMetric: analysis.chartMetric === 'area' ? 'area' : 'count' }
    })
    .filter((chart) => chart.groups.length > 0)
}

function buildSchemeSummary(rows) {
  const schemes = new Map()
  // every selected plot, public land too: the same total as the table and the other charts
  for (const row of rows) {
    const name = String(row.raw.scheme ?? '').trim() || 'Unspecified'
    const summary = schemes.get(name) ?? { name, allotted: 0, vacant: 0, other: 0, unknown: 0, total: 0 }
    summary[row.classification.administrativeStatus.key] += 1
    summary.total += 1
    schemes.set(name, summary)
  }
  // in series order (No.-1, No.-2 Part-I, Part-II, No.-3...), whatever schemes the data holds; "Unspecified" always last
  return [...schemes.values()].sort((a, b) => Number(a.name === 'Unspecified') - Number(b.name === 'Unspecified') ||
    a.name.localeCompare(b.name, undefined, { numeric: true }))
}

// schemes and sectors are numbered series: ascending, with "not recorded" last
function ascending(options) {
  const blank = ({ value }) => Number(value === SOURCE_VALUE_BLANK)
  return [...options].sort((a, b) => blank(a) - blank(b) || a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' }))
}

function buildColumnOptions(rows, getValue) {
  const counts = new Map()
  for (const row of rows) {
    const raw = getValue(row)
    const value = raw == null || raw === '' ? SOURCE_VALUE_BLANK : String(raw)
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, label: sourceOptionLabel(value), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, undefined, { numeric: true }))
}

function buildAreaOptions(rows) {
  const counts = new Map()
  for (const row of rows) {
    const area = row.classification.sourceAreaSqM
    const value = area == null ? SOURCE_VALUE_BLANK : area
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([value, count]) => ({
      value: value === SOURCE_VALUE_BLANK ? SOURCE_VALUE_BLANK : String(value),
      label: value === SOURCE_VALUE_BLANK ? 'Not recorded' : String(value),
      count,
    }))
    .sort((a, b) => {
      if (a.value === SOURCE_VALUE_BLANK) return 1
      if (b.value === SOURCE_VALUE_BLANK) return -1
      return Number(a.value) - Number(b.value)
    })
}

function buildFilterOptions(baseRows, filters) {
  // faceted search: the options of a filter are counted with EVERY OTHER selection applied (its own selection is left out so
  // the person can still switch it), so choosing a property type narrows the schemes and sectors just as choosing a scheme
  // narrows the property types
  const facetRows = (filterKey) => baseRows.filter((row) => matchesFilters(row, { ...filters, [filterKey]: null }))
  const schemes = ascending(buildColumnOptions(facetRows('scheme'), ({ raw }) => raw.scheme))
  const sectors = ascending(buildColumnOptions(facetRows('sector'), ({ raw }) => raw.sector))
  const administrativeStatusRows = facetRows('administrativeStatus')
  const administrativeStatuses = STATUS_OPTIONS.map((option) => ({
    ...option,
    count: administrativeStatusRows.filter(
      ({ classification }) => classification.administrativeStatus.key === option.key,
    ).length,
  })).filter(({ count }) => count > 0)
  const mainCategories = countBy(
    facetRows('mainCategory'),
    ({ classification }) => classification.mainCategory.key,
    ({ classification }) => classification.mainCategory.label,
  )
  const classificationStatuses = countBy(
    facetRows('classificationStatus'),
    ({ classification }) => classification.classificationStatus,
    ({ classification }) => CLASSIFICATION_STATUS_LABELS[classification.classificationStatus],
  )
  const propertyForms = new Map()
  for (const row of facetRows('propertyForm')) {
    const { propertyForm } = row.classification
    const current = propertyForms.get(propertyForm.key) ?? { ...propertyForm, count: 0 }
    current.count += 1
    propertyForms.set(propertyForm.key, current)
  }
  const sourceValues = Object.fromEntries(
    Object.entries(SOURCE_FILTER_FIELDS).map(([filterKey, sourceField]) => [
      filterKey,
      buildColumnOptions(facetRows(filterKey), ({ raw }) => raw[sourceField]),
    ]),
  )
  // road width: five groups (below 9 | 9 to under 12 | 12 to under 18 | 18 to under 24 | 24 and above), then "no road within 6 m"
  const widthRows = facetRows('sourceRoadWidth')
  const widthOf = ({ raw }) => (raw.main_road_width_m == null || String(raw.main_road_width_m).trim() === '' ? null : Number(raw.main_road_width_m))
  sourceValues.sourceRoadWidth = [
    ...ROAD_WIDTH_BANDS.map(({ value, label }) => {
      const range = parseMeasuredRange(value)
      const count = widthRows.filter((row) => {
        const width = widthOf(row)
        return width != null && (range.min == null || width >= range.min) && (range.max == null || width < range.max)
      }).length
      return { value, label, count }
    }).filter(({ count }) => count > 0),
    ...(sourceValues.sourceRoadWidth ?? []).filter(({ value }) => value === SOURCE_VALUE_BLANK).map((option) => ({ ...option, label: 'No road within 6 m' })),
  ]
  const paymentCounts = new Map()
  for (const row of facetRows('paymentStatus')) {
    const status = getPaymentStatus(getPaymentDetails(row.raw))
    paymentCounts.set(status, (paymentCounts.get(status) ?? 0) + 1)
  }
  const paymentStatuses = PAYMENT_STATUS_ORDER
    .filter((status) => paymentCounts.has(status))
    .map((value) => ({ value, count: paymentCounts.get(value) }))

  return {
    schemes,
    sectors,
    mainCategories,
    classificationStatuses,
    sourceValues,
    sourceAreaValues: buildAreaOptions(facetRows('sourceAreaSqM')),
    paymentStatuses,
    propertyForms: [...propertyForms.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    administrativeStatuses,
  }
}

function summarizeKpis(rows) {
  const areas = rows.map(({ classification }) => classification.sourceAreaSqM)
    .filter((value) => value != null && value > 0)
  const storedAreas = rows
    .map(({ raw }) => storedAreaOrNull(raw.area))
    .filter((value) => value != null)
  const totalArea = storedAreas.reduce((total, area) => total + area, 0)
  const statusCounts = { allotted: 0, vacant: 0, other: 0, unknown: 0 }
  let reviewCount = 0
  for (const row of propertyRows(rows)) {
    statusCounts[row.classification.administrativeStatus.key] += 1
    if (row.classification.classificationStatus === 'needs-review') reviewCount += 1
  }

  const totalAreaSqM = areas.reduce((total, area) => total + area, 0)
  const counted = propertyRows(rows)
  const publicLand = rows.filter(({ classification }) => !classification.countsAsProperty)
  return {
    spatialFeatureCount: rows.length,
    propertyParcelCount: counted.length,
    publicLandParcelCount: publicLand.length,
    allottedParcelCount: statusCounts.allotted,
    vacantParcelCount: statusCounts.vacant,
    otherStatusParcelCount: statusCounts.other,
    unknownStatusParcelCount: statusCounts.unknown,
    classificationReviewCount: reviewCount,
    sourceAreaRecordCount: areas.length,
    totalArea,
    // most records have no area (or 0) in the `area` column: say how many the total is built from
    areaRecordCount: storedAreas.filter((area) => area > 0).length,
    totalSourceAreaSqM: totalAreaSqM,
    missingSourceAreaCount: rows.length - areas.length,
    // plots the field team inspected (a remark), counted by plot, public land included
    fieldRemarkPlotCount: rows.filter(({ raw }) => raw.field_remark_code).length,
    fieldRemarkDisputePlotCount: rows.filter(({ raw }) => raw.dispute_reported === 'true').length,
    registeredPropertyRecordCount: null,
    physicalStatus: 'Unknown',
  }
}

function buildMapLegend(rows, analysis) {
  const groups = analysis.mapLegendField === 'administrativeStatus'
    ? STATUS_OPTIONS.map(({ key, label }) => ({
        key,
        label,
        count: propertyRows(rows).filter(({ classification }) => classification.administrativeStatus.key === key).length,
      }))
    : countBy(
        rows,
        ({ classification }) => classification.mainCategory.key,
        ({ classification }) => classification.mainCategory.label,
      )

  return {
    title: analysis.mapLegendField === 'administrativeStatus' ? 'Administrative status' : 'DSS-assessed category',
    field: analysis.mapLegendField,
    items: groups
      .filter(({ count }) => count > 0)
      .map((group) => ({ ...group, colorKey: group.key })),
  }
}

function readIntegerIds(rows) {
  return rows.map(({ raw }) => {
    const id = Number(raw.gid)
    if (!Number.isSafeInteger(id) || id < 0) {
      throw new Error(`GIS feature identifier "${raw.gid}" is not a valid integer.`)
    }
    return id
  })
}

function normalizeBoundingBox(value) {
  if (value == null) return null
  if (!Array.isArray(value) || value.length !== 4) {
    throw badRequest('bbox must contain [minX, minY, maxX, maxY].')
  }
  const bbox = value.map(Number)
  if (!bbox.every(Number.isFinite) || bbox[0] < -180 || bbox[2] > 180 || bbox[1] < -90 || bbox[3] > 90) {
    throw badRequest('bbox must contain finite longitude and latitude values.')
  }
  if (bbox[0] >= bbox[2] || bbox[1] >= bbox[3]) {
    throw badRequest('bbox minimum coordinates must be less than maximum coordinates.')
  }
  return bbox
}

const PROPERTY_TYPE_KEYS = ['residential', 'non residential', 'vacant']
// the dashboard's colour class of each kind of public land (config/dssThemes.js)
const NATURE_THEME_KEY = { park: 'park', 'green-belt': 'green-belt', institutional: 'institutional', utility: 'public-utility', road: 'road', 'railway-land': 'railway-land', water: 'water', village: 'village', reserved: 'reserved' }
const filled = (value) => value != null && String(value).trim() !== ''

// how many selected plots fall in each colour class of the map (same keys as the dashboard's config/dssThemes.js)
function buildThemeCounts(rows) {
  const count = (keyOf, onlyProperty = false) => {
    const totals = new Map()
    for (const row of onlyProperty ? propertyRows(rows) : rows) totals.set(keyOf(row), (totals.get(keyOf(row)) ?? 0) + 1)
    return [...totals].map(([key, total]) => ({ key, count: total }))
  }
  const countProperty = (keyOf) => count(keyOf, true)
  return {
    landUse: count(({ classification }) => classification.mainCategory.key),
    status: countProperty(({ classification }) => classification.administrativeStatus.key),
    propertyType: count(({ raw, classification }) => {
      if (!classification.countsAsProperty) return NATURE_THEME_KEY[classification.nature] ?? 'other'
      const text = String(raw.property_t ?? '').trim().toLowerCase()
      if (!text) return 'unknown'
      return PROPERTY_TYPE_KEYS.includes(text) ? text : 'other'
    }),
    payment: countProperty(({ raw }) => getPaymentStatus(getPaymentDetails(raw))),
    fieldRemark: count(({ raw }) => (raw.field_remark_code ? 'remark' : 'none')), // plots with a field remark (drawn with a stronger outline)
  }
}

// how complete the selected records are
function buildCoverage(allRows) {
  const rows = propertyRows(allRows)
  const having = (test) => rows.filter(({ raw }) => test(raw)).length
  return {
    records: rows.length,
    status: having((raw) => filled(raw.status)),
    propertyId: having((raw) => filled(raw.uniqueprop)),
    cost: having((raw) => parseAmount(raw.propertyco) > 0),
    payment: having((raw) => parseAmount(raw.paidamount) != null),
  }
}

export function createDssService(repository) {
  if (!repository ||
    typeof repository.getDssLayoutRecords !== 'function' ||
    typeof repository.getDssSelectionExtent !== 'function' ||
    typeof repository.getDssMapFeatures !== 'function') {
    throw new Error('DSS repository must provide record, extent and map-feature queries.')
  }

  let cachedRawRows = null
  let cachedPreparedRows = null

  async function getPreparedRows() {
    const rawRows = await repository.getDssLayoutRecords()
    if (rawRows !== cachedRawRows) {
      cachedRawRows = rawRows
      cachedPreparedRows = toPreparedRows(rawRows)
    }
    return cachedPreparedRows
  }

  async function prepare(analysisIdValue, filtersValue) {
    const analysisId = analysisIdValue || DEFAULT_DSS_ANALYSIS_ID
    const analysis = getDssAnalysis(analysisId)
    if (!analysis) throw badRequest(`Unsupported DSS analysis: ${analysisId}.`)
    const filters = normalizeFilters(filtersValue)
    const preparedRows = await getPreparedRows()
    const baseRows = preparedRows.filter((row) => matchesConfiguredCondition(row, analysis.classificationCondition))
    const selectedRows = baseRows.filter((row) => matchesFilters(row, filters))
    return { analysis, filters, preparedRows, baseRows, selectedRows }
  }

  return {
    getAnalyses() {
      return { analyses: getPublicDssAnalyses(), defaultAnalysisId: DEFAULT_DSS_ANALYSIS_ID }
    },

    async getFilterOptions(inputValue = {}) {
      const input = assertObject(inputValue, 'request')
      const { filters, baseRows } = await prepare(input.analysisId, input.filters)
      return buildFilterOptions(baseRows, filters)
    },

    async exportRecords(inputValue = {}) {
      const input = assertObject(inputValue, 'request')
      const { analysis, filters, selectedRows } = await prepare(input.analysisId, input.filters)
      return {
        analysis: getPublicDssAnalyses().find(({ id }) => id === analysis.id),
        filters,
        totalRecords: selectedRows.length,
        items: selectedRows.map(toReportRecord),
      }
    },

    async query(inputValue = {}) {
      const input = assertObject(inputValue, 'request')
      const {
        analysis,
        filters,
        preparedRows,
        baseRows,
        selectedRows,
      } = await prepare(input.analysisId, input.filters)
      const page = normalizePage(input.page, 'page', 1, 100000)
      const pageSize = normalizePage(input.pageSize, 'pageSize', 25, 100)
      const totalPages = Math.ceil(selectedRows.length / pageSize)
      const start = (page - 1) * pageSize
      const pageRows = selectedRows.slice(start, start + pageSize)
      const ids = readIntegerIds(selectedRows)
      const extent = ids.length ? await repository.getDssSelectionExtent(ids) : null
      const reportRows = pageRows.map(toReportRecord)
      const schemeSummary = buildSchemeSummary(selectedRows)

      return {
        analysis: getPublicDssAnalyses().find(({ id }) => id === analysis.id),
        filters,
        counts: {
          totalSourceRecordCount: preparedRows.length,
          sourceRecordCount: selectedRows.length,
          spatialFeatureCount: ids.length,
          registeredPropertyRecordCount: null,
        },
        kpis: summarizeKpis(selectedRows),
        charts: buildCharts(selectedRows, analysis),
        schemeSummary,
        coverage: buildCoverage(selectedRows),
        filterOptions: buildFilterOptions(baseRows, filters),
        records: {
          items: reportRows,
          page,
          pageSize,
          totalRecords: selectedRows.length,
          totalPages,
        },
        map: {
          analysisId: analysis.id,
          filters,
          mappingMode: analysis.mappingMode,
          visualizationType: analysis.mapVisualizationType,
          colorBy: analysis.mapColorBy,
          legend: buildMapLegend(selectedRows, analysis),
          themes: buildThemeCounts(selectedRows),
          extent,
          featureCount: ids.length,
        },
      }
    },

    async getMapFeatures(inputValue = {}) {
      const input = assertObject(inputValue, 'request')
      const { analysis, filters, selectedRows } = await prepare(input.analysisId, input.filters)
      const bbox = normalizeBoundingBox(input.bbox)
      if (!bbox) throw badRequest('bbox is required for DSS map-feature queries.')
      const simplifyToleranceMeters = input.simplifyToleranceMeters == null
        ? 0
        : Number(input.simplifyToleranceMeters)
      if (!Number.isFinite(simplifyToleranceMeters) ||
        simplifyToleranceMeters < 0 ||
        simplifyToleranceMeters > 10) {
        throw badRequest('simplifyToleranceMeters must be a number between 0 and 10.')
      }
      const ids = readIntegerIds(selectedRows)
      const rows = ids.length
        ? await repository.getDssMapFeatures(ids, bbox, simplifyToleranceMeters)
        : []
      const byId = new Map(selectedRows.map((row) => [String(row.raw.gid), row]))
      const features = rows.map((row) => {
        const prepared = byId.get(String(row.gid))
        if (!prepared) throw new Error(`Map query returned unselected layout record ${row.gid}.`)
        let geometry = row.geometry
        if (typeof geometry === 'string') geometry = JSON.parse(geometry)
        return {
          type: 'Feature',
          id: String(row.gid),
          geometry,
          properties: {
            property_t: prepared.raw.property_t,
            status: prepared.raw.status,
            paymentStatus: getPaymentStatus(getPaymentDetails(prepared.raw)),
            landUse: prepared.classification.mainCategory.key,
            nature: prepared.classification.nature, // public land is told apart by its nature (park, green belt, school...)
          },
        }
      })

      return {
        type: 'FeatureCollection',
        analysisId: analysis.id,
        filters,
        totalSelectedFeatureCount: selectedRows.length,
        returnedFeatureCount: features.length,
        bbox,
        features,
      }
    },

    async getFeatureDetails(inputValue = {}) {
      const input = assertObject(inputValue, 'request')
      const gid = input.gid == null ? '' : String(input.gid)
      if (!/^[0-9]{1,19}$/.test(gid)) {
        throw badRequest('gid must be a positive integer record ID.')
      }
      const { analysis, selectedRows } = await prepare(input.analysisId, input.filters)
      const row = selectedRows.find(({ raw }) => String(raw.gid) === gid)
      if (!row) throw badRequest(`DSS map record ${gid} is not in the current selection.`)
      const result = { properties: toMapFeatureProperties(row, analysis) }
      if (input.includeGeometry === true) {
        const [feature] = await repository.getDssMapFeatures(readIntegerIds([row]), null, 0)
        let geometry = feature?.geometry ?? null
        if (typeof geometry === 'string') geometry = JSON.parse(geometry)
        result.geometry = geometry
      }
      return result
    },
  }
}
