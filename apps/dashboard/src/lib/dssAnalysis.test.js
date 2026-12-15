import { describe, expect, it } from 'vitest'
import {
  buildDssFilterOptionsRequest,
  buildDssRequest,
  fetchDssWithRetry,
  mergeDssChartSelection,
  reconcileDssFilters,
  updateDssFilter,
} from './dssAnalysis.js'

describe('DSS selection helpers', () => {
  it('builds a parameter-only request and omits empty optional filters', () => {
    expect(buildDssRequest({
      analysisId: 'group-housing-allotment',
      scheme: 'Vrindavan',
      sector: '',
      administrativeStatus: 'vacant',
      sourceStatus: 'Alloted',
      sourceCategory: 'GROUP HOUSING',
      sourcePropertyT: 'Residential',
      sourcePropertyt: 'Residential',
      sourcePropertyCo: '2500000',
      sourceAreaSqM: '1000',
    }, 2, 20)).toEqual({
      analysisId: 'group-housing-allotment',
      filters: {
        scheme: 'Vrindavan',
        administrativeStatus: 'vacant',
        sourceStatus: 'Alloted',
        sourceCategory: 'GROUP HOUSING',
        sourcePropertyT: 'Residential',
        sourcePropertyCo: '2500000',
        sourceAreaSqM: 1000,
      },
      page: 2,
      pageSize: 20,
    })
  })

  it('rejects invalid source area values before making a request', () => {
    expect(() => buildDssRequest({ analysisId: 'group-housing-allotment', sourceAreaSqM: 'large' }))
      .toThrow(/sourceAreaSqM must be a finite non-negative number/)
  })

  it('sends custom payment range filters and rejects invalid range bounds', () => {
    expect(buildDssRequest({
      analysisId: 'layout-parcels',
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingAmount',
      paymentRangeMin: '100000',
      paymentRangeMax: '500000',
    }).filters).toEqual({
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingAmount',
      paymentRangeMin: 100000,
      paymentRangeMax: 500000,
    })
    expect(() => buildDssRequest({
      analysisId: 'layout-parcels',
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingAmount',
      paymentRangeMin: '500000',
      paymentRangeMax: '100000',
    })).toThrow(/paymentRangeMin must be less than or equal to paymentRangeMax/)

    expect(buildDssRequest({
      analysisId: 'layout-parcels',
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingPercentage',
      paymentRangeMin: '25',
      paymentRangeMax: '75',
    }).filters).toEqual({
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingPercentage',
      paymentRangeMin: 25,
      paymentRangeMax: 75,
    })
  })

  it('lets a payment group narrow the other filter options like any other choice', () => {
    expect(buildDssFilterOptionsRequest({
      analysisId: 'layout-parcels',
      scheme: 'Vrindavan',
      paymentStatus: 'above-0-up-to-25',
    })).toEqual({
      analysisId: 'layout-parcels',
      filters: { scheme: 'Vrindavan', paymentStatus: 'above-0-up-to-25' },
    })
  })

  it('counts a custom payment range once it is applied, not while it is typed', () => {
    const typed = { analysisId: 'layout-parcels', scheme: 'Vrindavan', paymentStatus: 'custom', paymentRangeBy: 'paidPercentage', paymentRangeMin: '3', paymentRangeMax: '' }
    // nothing applied yet: the half typed range is left out (it would not even be a valid request)
    expect(buildDssFilterOptionsRequest(typed, { analysisId: 'layout-parcels', scheme: 'Vrindavan' })).toEqual({
      analysisId: 'layout-parcels',
      filters: { scheme: 'Vrindavan' },
    })
    // a range was applied: the options are counted with it, whatever is typed in the boxes now
    const applied = { ...typed, paymentRangeMin: '30', paymentRangeMax: '60' }
    expect(buildDssFilterOptionsRequest(typed, applied).filters).toMatchObject({
      scheme: 'Vrindavan', paymentStatus: 'custom', paymentRangeBy: 'paidPercentage', paymentRangeMin: 30, paymentRangeMax: 60,
    })
  })

  it('keeps the other choices when one changes, but starts a payment range over', () => {
    expect(updateDssFilter({
      sourcePropertyT: 'Residential', scheme: 'Vrindavan', sector: 'Sector 1', paymentStatus: 'custom',
      paymentRangeBy: 'paidAmount', paymentRangeMin: '10', paymentRangeMax: '20',
    }, 'scheme', 'Vrindavan Extension')).toMatchObject({
      sourcePropertyT: 'Residential', scheme: 'Vrindavan Extension', sector: 'Sector 1', paymentStatus: '',
      paymentRangeBy: 'remainingAmount', paymentRangeMin: '', paymentRangeMax: '',
    })
  })

  it('drops the choices that no longer exist among the options, keeping the one just changed', () => {
    const filters = { scheme: 'A', sector: 'Sector 9', sourcePropertyT: 'Vacant', sourceCategory: 'PLOT' }
    const options = {
      schemes: [{ value: 'A' }], sectors: [{ value: 'Sector 1' }],
      sourceValues: { sourcePropertyT: [{ value: 'Vacant' }], sourceCategory: [{ value: 'PLOT' }] },
    }
    expect(reconcileDssFilters(filters, options, 'sourcePropertyT')).toEqual({ scheme: 'A', sector: 'Sector 1', sourcePropertyT: 'Vacant', sourceCategory: 'PLOT' }) // Sector 9 is dropped, then the one remaining sector is filled in
    const unchanged = { scheme: 'A' }
    expect(reconcileDssFilters(unchanged, options, 'sector')).toBe(unchanged)
  })

  it('fills in a filter that has only one possible value left', () => {
    const options = { schemes: [{ value: 'Vrindavan Yojana No.-4' }], sectors: [{ value: 'Sector 19' }, { value: 'Sector 20' }], sourceValues: { sourcePropertyT: [{ value: 'Vacant' }] } }
    expect(reconcileDssFilters({ scheme: '', sector: 'Sector 19', sourcePropertyT: '', paymentStatus: '' }, options, 'sector')).toMatchObject({ scheme: 'Vrindavan Yojana No.-4', sector: 'Sector 19', sourcePropertyT: 'Vacant' })
    // nothing chosen yet: nothing is filled in
    expect(reconcileDssFilters({ scheme: '', sector: '' }, options, '')).toEqual({ scheme: '', sector: '' })
  })

  it('clears custom payment bounds when payment status changes', () => {
    expect(updateDssFilter({
      paymentStatus: 'custom',
      paymentRangeBy: 'paidAmount',
      paymentRangeMin: '10',
      paymentRangeMax: '20',
    }, 'paymentStatus', 'fully-paid')).toMatchObject({
      paymentStatus: 'fully-paid',
      paymentRangeBy: 'remainingAmount',
      paymentRangeMin: '',
      paymentRangeMax: '',
    })
  })

  it('retries a transient gateway error once', async () => {
    const originalFetch = globalThis.fetch
    let attempts = 0
    globalThis.fetch = async () => {
      attempts += 1
      return new Response('', { status: attempts === 1 ? 503 : 200 })
    }

    try {
      const response = await fetchDssWithRetry('/api/dss/query', { method: 'POST' })
      expect(response.status).toBe(200)
      expect(attempts).toBe(2)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('does not retry a database server error', async () => {
    const originalFetch = globalThis.fetch
    let attempts = 0
    globalThis.fetch = async () => {
      attempts += 1
      return new Response('', { status: 500 })
    }

    try {
      const response = await fetchDssWithRetry('/api/dss/query', { method: 'POST' })
      expect(response.status).toBe(500)
      expect(attempts).toBe(1)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('merges a chart filter into the same active DSS selection', () => {
    expect(mergeDssChartSelection({
      analysisId: 'group-housing-allotment',
      scheme: 'Vrindavan',
      administrativeStatus: '',
    }, { administrativeStatus: 'vacant' })).toEqual({
      analysisId: 'group-housing-allotment',
      scheme: 'Vrindavan',
      administrativeStatus: 'vacant',
    })
  })

  it('rejects malformed chart selections', () => {
    expect(() => mergeDssChartSelection({}, ['vacant'])).toThrow(/must be an object/)
  })
})
