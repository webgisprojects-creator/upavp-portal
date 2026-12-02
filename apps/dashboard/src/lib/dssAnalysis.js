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

export function buildDssFilterOptionsRequest(filters) {
  const requestFilters = {
    ...filters,
    paymentStatus: '',
    paymentRangeBy: '',
    paymentRangeMin: '',
    paymentRangeMax: '',
  }
  const { analysisId, filters: normalizedFilters } = buildDssRequest(requestFilters, 1, 25)
  return { analysisId, filters: normalizedFilters }
}

export function updateDssFilter(filters, key, value) {
  const next = { ...filters, [key]: value }
  const index = CASCADING_FILTER_KEYS.indexOf(key)
  if (index >= 0) {
    for (const dependentKey of CASCADING_FILTER_KEYS.slice(index + 1)) {
      next[dependentKey] = ''
    }
    if (index < CASCADING_FILTER_KEYS.indexOf('paymentStatus')) {
      next.paymentRangeBy = 'remainingAmount'
      next.paymentRangeMin = ''
      next.paymentRangeMax = ''
    }
  }
  if (key === 'paymentStatus') {
    next.paymentRangeBy = 'remainingAmount'
    next.paymentRangeMin = ''
    next.paymentRangeMax = ''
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
