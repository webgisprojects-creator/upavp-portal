import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PUBLIC_LAND_COLOR, PUBLIC_LAND_COLORS, SUB_USE_COLORS, USE_GROUP_COLORS, colorOfSubUse, colorOfUseGroup } from './plotUseColors.js'
import { DSS_THEMES } from './dssThemes.js'
import { GREEN_BELT, PARK_GREEN, isGreen } from './semanticColors.js'

// the colour of each rule of the status style (fill = use, outline = status) that GeoServer draws the map with (the file the generator writes)
const statusStyle = readFileSync(new URL('../../../../geoserver/styles/planning/vrindavan_layout_status_use.sld', import.meta.url), 'utf8')
const ruleOf = (ruleName) => statusStyle.match(new RegExp(`<Rule><Name>${ruleName}</Name>[\\s\\S]*?</Rule>`))?.[0]
const fillOf = (ruleName) => ruleOf(ruleName)?.match(/name="fill">(#[0-9a-fA-F]{6})/)?.[1]
const strokeOf = (ruleName) => ruleOf(ruleName)?.match(/name="stroke">(#[0-9a-fA-F]{6})/)?.[1]

// colour distance (CIE Lab, ΔE76): below about 12 two colours are hard to tell apart on a map
const rgb = (hex) => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255] }
const linear = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
function lab(hex) {
  const [r, g, b] = rgb(hex).map(linear)
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}
const onWhite = (hex, opacity) => '#' + rgb(hex).map((c) => Math.round(c * opacity + 255 * (1 - opacity)).toString(16).padStart(2, '0')).join('')
const distance = (a, b) => Math.hypot(...lab(a).map((value, i) => value - lab(b)[i]))

describe('plot use colours', () => {
  it('none is green: green belongs to parks and green belt', () => {
    for (const [name, color] of [...Object.entries(USE_GROUP_COLORS), ...Object.entries(SUB_USE_COLORS)]) expect(isGreen(color), name).toBe(false)
    const greens = Object.entries(PUBLIC_LAND_COLORS).filter(([, color]) => isGreen(color)).map(([name]) => name)
    expect(greens).toEqual(['Parks', 'Green belt'])
  })
  it('the group colours are the ones the Land use analysis uses', () => {
    const landUse = Object.fromEntries(DSS_THEMES.landUse.classes.map(({ label, color }) => [label, color]))
    for (const group of ['Residential', 'Group housing', 'Commercial', 'Institutional', 'Mixed use']) expect(USE_GROUP_COLORS[group], group).toBe(landUse[group])
  })
  it('a sub-heading without its own shade takes the colour of its group', () => {
    expect(colorOfSubUse('Hotel and resort', 'Commercial')).toBe(USE_GROUP_COLORS.Commercial)
    expect(colorOfSubUse('Residential plots', 'Residential')).toBe(USE_GROUP_COLORS.Residential)
    expect(colorOfUseGroup('Unknown group')).toBe(USE_GROUP_COLORS['Use not stated'])
  })
  it('the colours of the map fill are distinct: no two are alike, solid or see-through over white', () => {
    const fills = { ...Object.fromEntries(Object.entries(USE_GROUP_COLORS).map(([name, color]) => [name, color])), ...SUB_USE_COLORS }
    const names = Object.keys(fills)
    for (const opacity of [1, 0.6]) {
      for (let i = 0; i < names.length; i += 1) {
        for (let j = i + 1; j < names.length; j += 1) {
          const apart = distance(onWhite(fills[names[i]], opacity), onWhite(fills[names[j]], opacity))
          expect(apart, `${names[i]} / ${names[j]} at ${opacity}`).toBeGreaterThanOrEqual(15)
        }
      }
    }
  })
  it('the EWS, LIG, MIG, HIG shades get darker in that order', () => {
    const lightness = (name) => lab(SUB_USE_COLORS[name])[0]
    expect(lightness('EWS')).toBeGreaterThan(lightness('LIG'))
    expect(lightness('LIG')).toBeGreaterThan(lightness('MIG'))
    expect(lightness('MIG')).toBeGreaterThan(lightness('HIG'))
  })
  it('the status colours are the OUTLINE colours the map is drawn with, and public land the fill it is drawn with', () => {
    const status = Object.fromEntries(DSS_THEMES.status.classes.map(({ key, color }) => [key, color]))
    expect(strokeOf('Vacant')).toBe(status.vacant)
    expect(strokeOf('Allotted')).toBe(status.allotted)
    expect(strokeOf('Other status')).toBe(status.other)
    expect(fillOf('Park and open space')).toBe(PARK_GREEN)
    expect(fillOf('Green belt')).toBe(GREEN_BELT)
    expect(fillOf('Public land')).toBe(PUBLIC_LAND_COLOR)
    expect(PUBLIC_LAND_COLORS.Parks).toBe(PARK_GREEN)
    expect(PUBLIC_LAND_COLORS['Green belt']).toBe(GREEN_BELT)
  })
  it('every use colour is drawn by a fill rule of the map style', () => {
    for (const [group, color] of Object.entries(USE_GROUP_COLORS)) expect(fillOf(group), group).toBe(color)
    for (const [sub, color] of Object.entries(SUB_USE_COLORS)) expect(fillOf(sub), sub).toBe(color)
  })
})
