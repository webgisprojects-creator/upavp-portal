import { describe, expect, it } from 'vitest'
import { DSS_THEMES } from './dssThemes.js'
import { DSS_COLORS } from './dssColors.js'
import { SCHEME_CLASSES } from './schemeColors.js'
import { NOTIFICATION_TINTS, VILLAGE_COLORS } from './villageColors.js'
import { LANDUSE_CLASSES } from './landuseClasses.js'
import { MASTERPLAN_GROUPS } from './masterplanClasses.js'
import { OVERLAY_SYMBOLS } from './overlaySymbols.js'
import { LULC_CLASS_COLORS } from './lulcClasses.js'
import { GREEN_BELT, PARK_GREEN, isGreen } from './semanticColors.js'

const GREEN_KEYS = new Set(['open-space', 'park', 'green-belt'])

describe('green is reserved for parks and green belt', () => {
  it('no analysis class other than parks and green belt is green', () => {
    for (const [id, theme] of Object.entries(DSS_THEMES))
      for (const { key, color } of theme.classes) if (!GREEN_KEYS.has(key)) expect(isGreen(color), `${id}/${key} ${color}`).toBe(false)
  })
  it('parks and green belt are green, and always the same colours', () => {
    expect(DSS_THEMES.propertyType.classes.find(({ key }) => key === 'park').color).toBe(PARK_GREEN)
    expect(DSS_THEMES.landUse.classes.find(({ key }) => key === 'open-space').color).toBe(PARK_GREEN)
    expect(DSS_THEMES.propertyType.classes.find(({ key }) => key === 'green-belt').color).toBe(GREEN_BELT)
    expect(DSS_COLORS.classification['open-space']).toBe(PARK_GREEN)
  })
  it('summary colours of the analysis have no green except parks', () => {
    for (const [domain, set] of Object.entries(DSS_COLORS))
      for (const [key, color] of Object.entries(set)) if (key !== 'open-space') expect(isGreen(color), `${domain}/${key}`).toBe(false)
  })
  it('schemes, villages, notification tints and boundaries are never green', () => {
    for (const { color, key } of SCHEME_CLASSES) expect(isGreen(color), `scheme ${key}`).toBe(false)
    for (const { color, village } of VILLAGE_COLORS) expect(isGreen(color), village).toBe(false)
    for (const { color, value } of NOTIFICATION_TINTS) expect(isGreen(color), value).toBe(false)
    for (const [id, { color }] of Object.entries(OVERLAY_SYMBOLS)) expect(isGreen(color), id).toBe(false)
  })
  it('sector land use: only the green family is green', () => {
    for (const { value, color, group } of LANDUSE_CLASSES) if (group !== 'Parks, green and water') expect(isGreen(color), value).toBe(false)
    expect(LANDUSE_CLASSES.filter(({ value, color }) => ['Water Bodies'].includes(value) && isGreen(color))).toEqual([])
  })
  it('masterplan: only the green group is green', () => {
    for (const group of MASTERPLAN_GROUPS) if (group.id !== 'green') for (const [value, color] of group.classes) expect(isGreen(color), value).toBe(false)
  })
  it('other cities land use classes are not green', () => {
    for (const [name, color] of Object.entries(LULC_CLASS_COLORS)) if (name !== 'vegetation') expect(isGreen(color), name).toBe(false)
  })
})

describe('colours stay apart', () => {
  it('no two classes of one analysis theme share a colour', () => {
    for (const [id, theme] of Object.entries(DSS_THEMES)) {
      const colors = theme.classes.filter(({ missing }) => !missing).map(({ color }) => color)
      expect(new Set(colors).size, id).toBe(colors.length)
    }
  })
  it('schemes and villages have their own colour each', () => {
    expect(new Set(SCHEME_CLASSES.map(({ color }) => color)).size).toBe(SCHEME_CLASSES.length)
    expect(new Set(VILLAGE_COLORS.map(({ color }) => color)).size).toBe(VILLAGE_COLORS.length)
  })
})

describe('a park or green belt plot is green under every colouring and highlight', () => {
  it('every analysis theme gives them their green, whatever the value says', async () => {
    const { themeClass, themeColor } = await import('./dssThemes.js')
    for (const theme of Object.keys(DSS_THEMES)) {
      expect(themeColor(theme, 'Residential', 'park'), theme).toBe(PARK_GREEN)
      expect(themeClass(theme, 'fully-paid', 'green-belt').color, theme).toBe(GREEN_BELT)
      expect(themeColor(theme, 'Residential', undefined), theme).not.toBe(PARK_GREEN)
    }
  })
  it('a highlight wash does not tint them', async () => {
    const { washFor, MATCH } = await import('./highlightStyles.js')
    expect(washFor(MATCH.fill, 'park')).toBe('rgba(0, 0, 0, 0)')
    expect(washFor(MATCH.fill, 'green-belt')).toBe('rgba(0, 0, 0, 0)')
    expect(washFor(MATCH.fill, 'road')).toBe(MATCH.fill)
  })
})
