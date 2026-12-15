import { describe, expect, it } from 'vitest'
import { ROAD_MATCH_STYLE, roadHighlightParams } from './roadHighlight.js'

describe('Roads layer while a road width is chosen', () => {
  it('changes nothing when no width is chosen', () => {
    expect(roadHighlightParams({ cqlFilter: '', setByViewer: false })).toEqual({})
  })
  it('draws the roads solid, unless the viewer set the transparency', () => {
    expect(roadHighlightParams({ cqlFilter: 'row_width >= 24', setByViewer: false }).ENV).toBe('fo:1')
    expect(roadHighlightParams({ cqlFilter: 'row_width >= 24', setByViewer: true }).ENV).toBeUndefined()
  })
  it('asks for the highlight style only when it is published', () => {
    const params = roadHighlightParams({ cqlFilter: 'row_width >= 24', setByViewer: false })
    if (ROAD_MATCH_STYLE) expect(params.STYLES).toBe(ROAD_MATCH_STYLE)
    else expect(params.STYLES).toBeUndefined()
  })
})
