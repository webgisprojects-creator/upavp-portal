export const DEFAULT_DSS_FILTERS = {
  analysisId: 'layout-parcels',
  scheme: '',
  sector: '',
  administrativeStatus: '',
  mainCategory: '',
  propertyForm: '',
  classificationStatus: '',
  sourceAreaSqM: '',
  sourceCategory: '',
  sourceCategory1: '',
  sourceLandUse: '',
  sourcePropertyT: '',
  sourcePropertyCo: '',
  sourceHousingSegment: '',
  fieldRemark: '',
  hasFieldRemark: '',
  disputeReported: '',
  layoutMismatchReported: '',
  categoryGroup: '',
  categoryType: '',
  finish: '',
  sourceRoadWidth: '',
  sourceBlock: '',
  sourceStatus: '',
  paymentStatus: '',
  paymentRangeBy: 'remainingAmount',
  paymentRangeMin: '',
  paymentRangeMax: '',
}

const QUERY_FILTER_KEYS = [
  'scheme',
  'sector',
  'administrativeStatus',
  'mainCategory',
  'propertyForm',
  'classificationStatus',
  'sourceAreaSqM',
  'sourceCategory',
  'sourceCategory1',
  'sourceLandUse',
  'sourcePropertyT',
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
  'sourceStatus',
  'paymentStatus',
  'paymentRangeBy',
  'paymentRangeMin',
  'paymentRangeMax',
]
const SOURCE_VALUE_FILTERS = new Set([
  'scheme',
  'sector',
  'sourceCategory',
  'sourceCategory1',
  'sourceLandUse',
  'sourcePropertyT',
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
  'sourceStatus',
])
const SOURCE_VALUE_BLANK = '__DSS_SOURCE_BLANK__'
const CASCADING_FILTER_KEYS = [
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
]

export function buildDssRequest(filters, page = 1, pageSize = 25) {
  const { analysisId, ...candidateFilters } = filters
  const normalizedFilters = {}

  for (const key of QUERY_FILTER_KEYS) {
    if (key.startsWith('paymentRange') && candidateFilters.paymentStatus !== 'custom') continue
    const value = candidateFilters[key]
    if (value == null || value === '') continue
    if (key === 'sourceAreaSqM') {
      if (key === 'sourceAreaSqM' && value === SOURCE_VALUE_BLANK) {
        normalizedFilters[key] = value
        continue
      }
      const number = Number(value)
      if (!Number.isFinite(number) || number < 0) {
        throw new Error(`${key} must be a finite non-negative number.`)
      }
      normalizedFilters[key] = number
    } else if (key === 'paymentRangeMin' || key === 'paymentRangeMax') {
      const number = Number(value)
      if (!Number.isFinite(number)) throw new Error(`${key} must be a finite number.`)
      normalizedFilters[key] = number
    } else if (SOURCE_VALUE_FILTERS.has(key)) {
      normalizedFilters[key] = String(value)
    } else {
      normalizedFilters[key] = String(value).trim()
    }
  }

  if (candidateFilters.paymentStatus === 'custom') {
    if (normalizedFilters.paymentRangeMin == null || normalizedFilters.paymentRangeMax == null) {
      throw new Error('Custom payment ranges require a minimum and maximum.')
    }
    if (normalizedFilters.paymentRangeMin > normalizedFilters.paymentRangeMax) {
      throw new Error('paymentRangeMin must be less than or equal to paymentRangeMax.')
    }
  }

  return {
    analysisId: analysisId || 'layout-parcels',
    filters: normalizedFilters,
    page,
    pageSize,
  }
}

// The options of every filter are counted with all the OTHER choices applied, the payment choice included: choosing "Paid 0% to 25%" or a
// custom range narrows the schemes, sectors, statuses... like any other choice. A custom range is typed into boxes, so it counts only once it
// is APPLIED (the boxes may be half typed, and a half typed range is not a valid request): `applied` holds the filters that were applied.
export function buildDssFilterOptionsRequest(filters, applied = filters) {
  let requestFilters = filters
  if (filters.paymentStatus === 'custom') {
    requestFilters = applied?.paymentStatus === 'custom'
      ? { ...filters, paymentRangeBy: applied.paymentRangeBy, paymentRangeMin: applied.paymentRangeMin, paymentRangeMax: applied.paymentRangeMax }
      : { ...filters, paymentStatus: '', paymentRangeBy: '', paymentRangeMin: '', paymentRangeMax: '' }
  }
  const { analysisId, filters: normalizedFilters } = buildDssRequest(requestFilters, 1, 25)
  return { analysisId, filters: normalizedFilters }
}

// A choice narrows the options of every other filter (the server counts each filter's options with all the other choices applied).
// The other choices are kept; reconcileDssFilters drops the ones the new choice makes impossible.
export function updateDssFilter(filters, key, value) {
  const next = { ...filters, [key]: value }
  if (key === 'paymentStatus' || CASCADING_FILTER_KEYS.includes(key)) {
    // a payment range belongs to one payment status: any other choice starts it over
    next.paymentRangeBy = 'remainingAmount'
    next.paymentRangeMin = ''
    next.paymentRangeMax = ''
    if (key !== 'paymentStatus' && next.paymentStatus === 'custom') next.paymentStatus = ''
  }
  return next
}

const BLANK_VALUE = '__DSS_SOURCE_BLANK__'
// the option lists of a filter response, by filter key: { key: [value, ...] }
function optionValues(options) {
  const pick = (list, field = 'value') => (list ?? []).map((item) => String(item[field]))
  return {
    scheme: pick(options.schemes),
    sector: pick(options.sectors),
    mainCategory: pick(options.mainCategories, 'key'),
    administrativeStatus: pick(options.administrativeStatuses, 'key'),
    sourceAreaSqM: pick(options.sourceAreaValues),
    ...Object.fromEntries(Object.entries(options.sourceValues ?? {}).map(([key, list]) => [key, pick(list)])),
  }
}

// Keeps the filters consistent with each other after a choice (nested filters):
//  1. a choice that the new options no longer contain is dropped (the filter just changed is always kept);
//  2. a filter left with exactly ONE possible value is filled in for the person, so choosing a plot's sector or type fills in its scheme.
// Returns the same object when nothing changed.
export function reconcileDssFilters(filters, options, changedKey) {
  if (!options) return filters
  const lists = optionValues(options)
  let next = filters
  for (const [key, values] of Object.entries(lists)) {
    if (key === changedKey || !(key in filters) || !filters[key]) continue
    if (!values.includes(String(filters[key]))) next = { ...next, [key]: '' }
  }
  const choosing = Object.keys(lists).some((key) => key in next && next[key])
  if (choosing) {
    for (const [key, values] of Object.entries(lists)) {
      if (!(key in next) || next[key] || key === 'sourceAreaSqM') continue // a lone recorded area is usually just 0: not worth filling in
      const real = values.filter((value) => value !== BLANK_VALUE)
      if (real.length === 1 && values.length === 1) next = { ...next, [key]: real[0] }
    }
  }
  return next
}

export function mergeDssChartSelection(filters, selection) {
  if (!selection || typeof selection !== 'object' || Array.isArray(selection)) {
    throw new Error('DSS chart selection must be an object.')
  }
  return { ...filters, ...selection }
}

export async function fetchDssWithRetry(url, options) {
  const response = await fetch(url, options)
  if (![502, 503, 504].includes(response.status)) return response

  await response.body?.cancel()
  await new Promise((resolve) => setTimeout(resolve, 300))
  if (options.signal?.aborted) {
    throw options.signal.reason ?? new DOMException('Request aborted.', 'AbortError')
  }
  return fetch(url, options)
}
