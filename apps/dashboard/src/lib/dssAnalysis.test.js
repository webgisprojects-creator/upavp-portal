import { describe, expect, it } from 'vitest'
import {
  buildDssFilterOptionsRequest,
  buildDssRequest,
  fetchDssWithRetry,
  mergeDssChartSelection,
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

  it('excludes payment choices and ranges from filter-option requests', () => {
    expect(buildDssFilterOptionsRequest({
      analysisId: 'layout-parcels',
      scheme: 'Vrindavan',
      paymentStatus: 'custom',
      paymentRangeBy: 'remainingAmount',
      paymentRangeMin: '',
      paymentRangeMax: '',
    })).toEqual({
      analysisId: 'layout-parcels',
      filters: { scheme: 'Vrindavan' },
    })
  })

  it('clears dependent selections when an upstream filter changes', () => {
    expect(updateDssFilter({
      mainCategory: 'residential',
      sourcePropertyT: 'Residential',
      scheme: 'Vrindavan',
      sector: 'Sector 1',
      administrativeStatus: 'vacant',
      sourceAreaSqM: '5000',
      sourceCategory: 'PLOT',
      sourceCategory1: 'Plot',
      sourceLandUse: 'Residential',
      sourcePropertyCo: '2500000',
      paymentStatus: 'fully-paid',
      paymentRangeBy: 'paidAmount',
      paymentRangeMin: '10',
      paymentRangeMax: '20',
    }, 'scheme', 'Vrindavan Extension')).toMatchObject({
      sourcePropertyT: '',
      scheme: 'Vrindavan Extension',
      sector: '',
      administrativeStatus: '',
      sourceAreaSqM: '',
      sourceCategory: '',
      sourceCategory1: '',
      sourceLandUse: '',
      sourcePropertyCo: '',
      paymentStatus: '',
      paymentRangeBy: 'remainingAmount',
      paymentRangeMin: '',
      paymentRangeMax: '',
    })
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
