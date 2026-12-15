import { describe, expect, it } from 'vitest'
import { buildChartHighlightFilter } from './chartHighlightFilter.js'

describe('chart highlight filters', () => {
  it('matches trimmed property type values, case-insensitively', () => {
    expect(buildChartHighlightFilter({ categoryProperty: 'property_t', className: 'Others' }))
      .toBe("strToLowerCase(strTrim(property_t))='others'")
  })

  it('matches normalized property statuses and adds active layout scope', () => {
    expect(buildChartHighlightFilter(
      { categoryProperty: 'status', className: 'Alloted' },
      "scheme='Scheme A'",
    )).toBe("strToLowerCase(strTrim(status))='alloted' AND (scheme='Scheme A')")
    expect(buildChartHighlightFilter({ categoryProperty: 'status', className: 'Status not recorded' }))
      .toBe("(status IS NULL OR strTrim(status)='' OR strToLowerCase(strTrim(status))='null') AND counts_as_property = true")
    expect(buildChartHighlightFilter({ categoryProperty: 'status', className: 'Other status' }))
      .toBe("strTrim(status)<>'' AND strToLowerCase(strTrim(status)) NOT IN ('alloted','vacant','null') AND counts_as_property = true")
    expect(buildChartHighlightFilter({ categoryProperty: 'status', className: 'Public land' })).toBe('counts_as_property = false')
  })

  it('escapes quotes and trims subclass values', () => {
    expect(buildChartHighlightFilter({
      categoryProperty: 'category',
      className: "Owner's",
      subClassName: 'Type A',
      subClassProperty: 'subclass',
    })).toBe("strTrim(category)='Owner''s' AND strTrim(subclass)='Type A'")
  })
})

describe('property type: not recorded', () => {
  it('Not recorded is an empty type or a type that is not a type, and never uses the category', () => {
    const filter = buildChartHighlightFilter({ categoryProperty: 'property_t', className: 'Null' })
    expect(filter).toContain("IN ('vacant','alloted','allotted')")
    expect(filter).toContain("strMatches(strTrim(property_t), '^[0-9]+$')")
    expect(filter).toContain('counts_as_property = true')
    expect(filter).not.toContain('property_type_inferred')
  })
})
