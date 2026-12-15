import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_DSS_FILTERS,
  buildDssFilterOptionsRequest,
  buildDssRequest,
  fetchDssWithRetry,
  mergeDssChartSelection,
} from './dssAnalysis.js'
import { API_BASE } from './paths.js'

const apiBaseUrl = API_BASE
const EMPTY_RESULT = null

async function readJson(response, description) {
  const text = await response.text()
  let result
  try {
    result = JSON.parse(text)
  } catch {
    throw new Error(`${description} returned an invalid response.`)
  }
  if (!response.ok) {
    throw new Error(result.error || `${description} returned HTTP ${response.status}.`)
  }
  return result
}

export function useDssAnalysis(city, enabled) {
  const [data, setData] = useState({ status: 'idle', result: EMPTY_RESULT, error: '' })
  const [analysisData, setAnalysisData] = useState({ status: 'idle', items: [], error: '' })
  const [request, setRequest] = useState({ filters: DEFAULT_DSS_FILTERS, page: 1, pageSize: 25 })
  const [draftFilters, setDraftFilters] = useState(DEFAULT_DSS_FILTERS)
  const [filterOptionsState, setFilterOptionsState] = useState({ requestKey: '', options: null, error: '' })
  const filterOptionsRequest = useMemo(
    () => buildDssFilterOptionsRequest(draftFilters, request.filters), // a custom payment range counts once it is applied
    [draftFilters, request.filters],
  )
  const filterOptionsRequestKey = JSON.stringify(filterOptionsRequest)
  const isAvailable = enabled && city === 'lucknow'

  useEffect(() => {
    if (!isAvailable) {
      return undefined
    }

    const controller = new AbortController()
    async function loadAnalyses() {
      try {
        const response = await fetch(`${apiBaseUrl}/dss/analyses`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
        })
        const result = await readJson(response, 'DSS analysis configuration API')
        if (!Array.isArray(result.analyses)) {
          throw new Error('DSS analysis configuration API did not return analysis definitions.')
        }
        if (!controller.signal.aborted) {
          setAnalysisData({ status: 'ready', items: result.analyses, error: '' })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setAnalysisData({
            status: 'error',
            items: [],
            error: error instanceof Error ? error.message : 'Unable to load DSS analysis definitions.',
          })
        }
      }
    }
    loadAnalyses()
    return () => controller.abort()
  }, [isAvailable])

  useEffect(() => {
    if (!isAvailable || analysisData.status !== 'ready') {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = filterOptionsRequestKey
    async function loadFilterOptions() {
      try {
        const response = await fetchDssWithRetry(`${apiBaseUrl}/dss/filter-options`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: requestKey,
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
        })
        const result = await readJson(response, 'DSS filter options API')
        if (
          !result.filterOptions ||
          typeof result.filterOptions !== 'object' ||
          Array.isArray(result.filterOptions)
        ) {
          throw new Error('DSS filter options API did not return filter options.')
        }
        if (!controller.signal.aborted) {
          setFilterOptionsState({ requestKey, options: result.filterOptions, error: '' })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setFilterOptionsState({
            requestKey,
            options: null,
            error: error instanceof Error ? error.message : 'Unable to load DSS filter options.',
          })
        }
      }
    }
    loadFilterOptions()
    return () => controller.abort()
  }, [analysisData.status, filterOptionsRequestKey, isAvailable])

  useEffect(() => {
    if (!isAvailable) {
      return undefined
    }

    const controller = new AbortController()
    const requestBody = buildDssRequest(request.filters, request.page, request.pageSize)
    const requestKey = JSON.stringify(requestBody)
    async function loadAnalysis() {
      try {
        const response = await fetchDssWithRetry(`${apiBaseUrl}/dss/query`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: requestKey,
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
        })
        const result = await readJson(response, 'DSS query API')
        if (!result.records || !Array.isArray(result.records.items) || !result.kpis || !result.map) {
          throw new Error('DSS query API did not return the required analysis, map and report data.')
        }
        if (!controller.signal.aborted) setData({ status: 'ready', result, error: '', requestKey })
      } catch (error) {
        if (!controller.signal.aborted) {
          setData({
            status: 'error',
            result: EMPTY_RESULT,
            error: error instanceof Error ? error.message : 'Unable to load DSS results.',
            requestKey,
          })
        }
      }
    }
    loadAnalysis()
    return () => controller.abort()
  }, [isAvailable, request])

  const updateDraft = useCallback((filters) => {
    setDraftFilters({ ...DEFAULT_DSS_FILTERS, ...filters })
  }, [])

  function applyFilters(filters) {
    const nextFilters = { ...DEFAULT_DSS_FILTERS, ...filters }
    setDraftFilters(nextFilters)
    setRequest((current) => ({
      ...current,
      filters: nextFilters,
      page: 1,
    }))
  }

  function selectChart(selection) {
    setRequest((current) => ({
      ...current,
      filters: mergeDssChartSelection(current.filters, selection),
      page: 1,
    }))
  }

  function resetFilters() {
    setDraftFilters(DEFAULT_DSS_FILTERS)
    setRequest({ filters: DEFAULT_DSS_FILTERS, page: 1, pageSize: 25 })
  }

  function setPage(page) {
    setRequest((current) => ({ ...current, page }))
  }

  async function exportTableRecords() {
    const requestKey = JSON.stringify(buildDssRequest(request.filters, request.page, request.pageSize))
    if (data.status !== 'ready' || data.requestKey !== requestKey || !data.result) {
      throw new Error('Wait for the current table records to finish loading before exporting.')
    }
    const requestBody = buildDssRequest(request.filters)
    const response = await fetchDssWithRetry(`${apiBaseUrl}/dss/export`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        analysisId: requestBody.analysisId,
        filters: requestBody.filters,
      }),
      signal: AbortSignal.timeout(60000),
    })
    const result = await readJson(response, 'DSS table export API')
    if (
      !Array.isArray(result.items) ||
      !Array.isArray(result.analysis?.reportColumns) ||
      !Number.isSafeInteger(result.totalRecords)
    ) {
      throw new Error('DSS table export API did not return all table records and columns.')
    }
    if (result.items.length !== result.totalRecords ||
      result.totalRecords !== data.result.records.totalRecords) {
      throw new Error('Exported row count does not match the current table total.')
    }
    return result
  }

  const result = isAvailable ? data.result : EMPTY_RESULT
  const requestKey = JSON.stringify(buildDssRequest(request.filters, request.page, request.pageSize))
  const status = !isAvailable
    ? 'idle'
    : analysisData.status === 'error'
      ? 'error'
      : analysisData.status !== 'ready'
        ? 'loading'
        : data.requestKey === requestKey
          ? data.status
          : 'loading'
  const normalizedRequest = buildDssRequest(request.filters)
  const sameSelection = result?.analysis?.id === normalizedRequest.analysisId &&
    Object.entries(normalizedRequest.filters).every(([key, value]) => result.filters?.[key] === value) &&
    Object.entries(result?.filters ?? {}).every(([key, value]) => value == null || normalizedRequest.filters[key] === value)
  const mapSignature = sameSelection ? JSON.stringify(result.map) : ''
  const mapSelection = useMemo(
    () => mapSignature ? JSON.parse(mapSignature) : null,
    [mapSignature],
  )

  return {
    status,
    error: isAvailable ? data.error || analysisData.error : '',
    analyses: isAvailable ? analysisData.items : [],
    analysisStatus: isAvailable ? analysisData.status : 'idle',
    filters: request.filters,
    result,
    filterOptions: isAvailable
      ? filterOptionsState.requestKey === filterOptionsRequestKey
        ? filterOptionsState.options ?? result?.filterOptions ?? null
        : result?.filterOptions ?? null
      : null,
    filterOptionsLoading: isAvailable &&
      analysisData.status === 'ready' &&
      filterOptionsState.requestKey !== filterOptionsRequestKey,
    filterOptionsError: isAvailable && filterOptionsState.requestKey === filterOptionsRequestKey
      ? filterOptionsState.error
      : '',
    mapSelection: isAvailable && analysisData.status === 'ready' ? mapSelection : null,
    applyFilters,
    updateDraft,
    selectChart,
    resetFilters,
    setPage,
    exportTableRecords,
  }
}
