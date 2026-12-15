import { describe, expect, it } from 'vitest'
import { dssRows, genericRows, layerRows, masterplanRows } from './popupFields.js'

describe('popup rows', () => {
  it('names the masterplan land use and its group', () => {
    expect(masterplanRows({ type: 'Suburb City Center', objectid: 4 }))
      .toEqual([['Proposed land use', 'Suburban city centre'], ['Category', 'Commercial']])
  })

  it('shows a plot record without empty or internal fields', () => {
    const rows = dssRows({ plotNumber: '10A/1', scheme: '', sector: 'Sector-10', propertyCost: 125000, paidAmount: null, sourceValues: { status: '' } })
    expect(rows).toEqual([['Plot number', '10A/1'], ['Sector', 'Sector-10'], ['Land use (As per Layout)', 'Not recorded'], ['Allotment status', 'Not recorded'], ['Unique property ID', 'Not recorded'], ['Property cost', '₹ 1,25,000']])
  })

  it('hides internal columns of other layers', () => {
    expect(genericRows({ gid: 1, vill_name: 'Kalli', lat: 2, area: '' })).toEqual([['Village', 'Kalli']])
  })
})

describe('road popup', () => {
  it('shows the road width only, and never a placeholder', () => {
    expect(layerRows('vrindavan-roads', { row_label: '9M Wide Road', category: 'Road', area: 'null', uniqueprop: 0 })).toEqual([['Road width', '9M Wide Road']])
    expect(layerRows('vrindavan-roads', { row_label: null })).toEqual([])
  })
})

describe('other cities popup', () => {
  it('uses words, rounds long numbers and drops drawing leftovers', () => {
    expect(genericRows({ scheme_na: 'Obaree', area_in_ac: '94.4442153383', area_in_ha: 38.22021794, shape_area: '48.03', perimeter: 4 }))
      .toEqual([['Scheme', 'Obaree'], ['Area (acre)', '94.44'], ['Area (hectare)', '38.22']])
  })
})
