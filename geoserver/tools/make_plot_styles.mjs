// Writes the zoomed-in plot styles (by property type, by allotment status) from the dashboard's colour list, so the map,
// the chart and the DSS use the same colours.   node geoserver/tools/make_plot_styles.mjs
import { writeFileSync } from 'node:fs'
import { DSS_THEMES, MISSING_LINE } from '../../apps/dashboard/src/config/dssThemes.js'
import { PUBLIC_LAND_COLOR, SUB_USE_COLORS, USE_GROUP_COLORS } from '../../apps/dashboard/src/config/plotUseColors.js'
import { GREEN_BELT, PARK_GREEN } from '../../apps/dashboard/src/config/semanticColors.js'
import { readFileSync } from 'node:fs'
import { sldFillOpacity } from '../../apps/dashboard/src/config/zoomOpacity.js'

const css = (name, value) => `<CssParameter name="${name}">${value}</CssParameter>`
const equals = (column, value) =>
  `<ogc:PropertyIsEqualTo matchCase="false"><ogc:PropertyName>${column}</ogc:PropertyName><ogc:Literal>${value}</ogc:Literal></ogc:PropertyIsEqualTo>`
const blank = (column) => `<ogc:Or><ogc:PropertyIsNull><ogc:PropertyName>${column}</ogc:PropertyName></ogc:PropertyIsNull>${equals(column, '')}</ogc:Or>`
// the ways the data writes a class (the status column spells "Alloted")
// written exactly as in the data: the map server compares capitals, whatever matchCase says
const VALUES = { allotted: ['Alloted', 'Allotted'], vacant: ['Vacant'], park: ['Park'], residential: ['Residential'], 'non residential': ['Non Residential'] }
// Public land (parks, green belt, schools, utilities, roads, railway land) is told apart by the column `nature`, which the database
// works out from the editable rules in lucknow.category_nature. Nothing is guessed here: change a rule, refresh, and the map,
// the charts and the analysis all follow.
const NATURE_OF_KEY = { park: 'park', 'green-belt': 'green-belt', institutional: 'institutional', 'public-utility': 'utility', road: 'road', 'railway-land': 'railway-land', water: 'water', village: 'village', reserved: 'reserved' }
const natureIs = (value) => `<ogc:PropertyIsEqualTo><ogc:PropertyName>nature</ogc:PropertyName><ogc:Literal>${value}</ogc:Literal></ogc:PropertyIsEqualTo>`
// outline by zoom: far away thousands of small plots would turn into a dark mass, so the line is hairline there and grows as you zoom in
const edgeWidth = `<CssParameter name="stroke-width"><ogc:Function name="Categorize"><ogc:Function name="env"><ogc:Literal>wms_scale_denominator</ogc:Literal><ogc:Literal>8600</ogc:Literal></ogc:Function><ogc:Literal>0.9</ogc:Literal><ogc:Literal>2133</ogc:Literal><ogc:Literal>0.6</ogc:Literal><ogc:Literal>8600</ogc:Literal><ogc:Literal>0.3</ogc:Literal><ogc:Literal>17000</ogc:Literal><ogc:Literal>0.1</ogc:Literal></ogc:Function></CssParameter>`
// A park or a green belt is green under EVERY colouring (type, status, scheme): these two rules come first in each style and every
// other rule leaves those plots alone, so nothing paints over the green.
const isGreenLand = '<ogc:Or>' + natureIs('park') + natureIs('green-belt') + '</ogc:Or>'
const notGreenLand = (inner) => `<ogc:And>${inner}<ogc:Not>${isGreenLand}</ogc:Not></ogc:And>`
const symbol = (color) =>
  `<PolygonSymbolizer><Fill>${css('fill', color)}${sldFillOpacity('plots')}</Fill><Stroke>${css('stroke', '#3a3a3a')}${edgeWidth}</Stroke></PolygonSymbolizer>`
const hatched = () => `<PolygonSymbolizer><Fill>${css('fill', '#ffffff')}${sldFillOpacity('plots')}</Fill></PolygonSymbolizer><PolygonSymbolizer><Fill><GraphicFill><Graphic><Mark><WellKnownName>shape://slash</WellKnownName><Stroke>${css('stroke', '#90a4ae')}${css('stroke-width', 0.8)}</Stroke></Mark><Size>10</Size></Graphic></GraphicFill></Fill><Stroke>${css('stroke', '#37474f')}${css('stroke-width', 0.7)}</Stroke></PolygonSymbolizer>`
const label = (column, scales, size) => `      <Rule><Name>${column} labels</Name>${scales}
        <TextSymbolizer><Label><ogc:PropertyName>${column}</ogc:PropertyName></Label>
          <Font>${css('font-family', 'SansSerif')}${css('font-size', size)}${css('font-weight', 'bold')}</Font>
          <LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>0.5</AnchorPointY></AnchorPoint></PointPlacement></LabelPlacement>
          <Halo><Radius>1.4</Radius><Fill>${css('fill', '#ffffff')}</Fill></Halo><Fill>${css('fill', '#111111')}</Fill>
          <VendorOption name="autoWrap">80</VendorOption><VendorOption name="goodnessOfFit">0.8</VendorOption>
        </TextSymbolizer></Rule>`

function style(name, title, themeId, column) {
  const rules = DSS_THEMES[themeId].classes.map(({ key, label: text, color, missing }) => {
    let filter = '<ElseFilter/>'
    const nature = themeId === 'propertyType' ? NATURE_OF_KEY[key] : undefined
    if (nature) filter = `<ogc:Filter>${natureIs(nature)}</ogc:Filter>`
    else if (key === 'unknown' && themeId === 'propertyType') filter = `<ogc:Filter><ogc:And>${blank(column)}<ogc:PropertyIsNull><ogc:PropertyName>nature</ogc:PropertyName></ogc:PropertyIsNull><ogc:PropertyIsNull><ogc:PropertyName>property_type_inferred</ogc:PropertyName></ogc:PropertyIsNull></ogc:And></ogc:Filter>`
    else if (key === 'unknown') filter = `<ogc:Filter>${blank(column)}</ogc:Filter>`
    else if (key !== 'other') {
      const values = VALUES[key] ?? [key]
      filter = `<ogc:Filter>${values.length > 1 ? `<ogc:Or>${values.map((v) => equals(column, v)).join('')}</ogc:Or>` : equals(column, values[0])}</ogc:Filter>`
    }
    // a plot with no recorded type but a clear category (db/infer-property-type.sql) is drawn as the type its category says
    if (themeId === 'propertyType' && (key === 'residential' || key === 'non residential')) {
      const inferred = key === 'residential' ? 'Residential' : 'Non Residential'
      filter = filter.replace('</ogc:Filter>', '').replace('<ogc:Filter>', `<ogc:Filter><ogc:Or>`) + `<ogc:And>${blank(column)}<ogc:PropertyIsEqualTo><ogc:PropertyName>property_type_inferred</ogc:PropertyName><ogc:Literal>${inferred}</ogc:Literal></ogc:PropertyIsEqualTo></ogc:And></ogc:Or></ogc:Filter>`
    }
    if (!nature && filter.startsWith('<ogc:Filter>')) filter = `<ogc:Filter>${notGreenLand(filter.slice(12, -13))}</ogc:Filter>` // park and green belt keep their own green
    return `      <Rule><Name>${text}</Name><Title>${text}</Title>${filter}${missing ? hatched() : symbol(color)}</Rule>`
  })
  const sld = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by geoserver/tools/make_plot_styles.mjs from apps/dashboard/src/config/dssThemes.js. Do not edit by hand. -->
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer><Name>Planning:vrindavan_layout</Name><UserStyle><Name>${name}</Name><Title>${title}</Title>
    <FeatureTypeStyle>
${rules.join('\n')}
    </FeatureTypeStyle>
    <FeatureTypeStyle>
${label('category', '<MinScaleDenominator>2133</MinScaleDenominator><MaxScaleDenominator>4300</MaxScaleDenominator>', 10)}
${label('plot_no_', '<MaxScaleDenominator>2133</MaxScaleDenominator>', 11)}
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
`
  writeFileSync(new URL(`../styles/planning/${name}.sld`, import.meta.url), sld)
  console.log('written', name)
}

style('vrindavan_layout_type', 'Plots by property type', 'propertyType', 'property_t')
// ALLOTMENT STATUS colouring: two things at once. The FILL says what the plot is used for (use_group / sub_use, made by db/plot-use.sql),
// the OUTLINE says its status. Passes, drawn in this order: 1 fill by use, 2 outline by status (wide when zoomed in), 3 a thin dark
// edge so neighbouring plots keep their shape, 4 labels. Public land has no use and no status: a pale grey fill (parks and green belt
// stay green) and a plain outline. A plot whose use_group is still empty (the database step not yet run) is drawn as "Use not stated".
const LADDER = ['EWS', 'LIG', 'MIG', 'HIG'] // the housing groups: ordered, so each has its own shade
const isProperty = '<ogc:PropertyIsNull><ogc:PropertyName>nature</ogc:PropertyName></ogc:PropertyIsNull>'
const notPublic = (inner) => `<ogc:And>${isProperty}${inner}</ogc:And>`
const colourRule = (name, title, filter, symbolizer) => `      <Rule><Name>${name}</Name><Title>${title}</Title>${filter}${symbolizer}</Rule>`
const fillOnly = (color) => `<PolygonSymbolizer><Fill>${css('fill', color)}${sldFillOpacity('plots')}</Fill></PolygonSymbolizer>`
const strokeOnly = (color, width) => `<PolygonSymbolizer><Stroke>${css('stroke', color)}${width}${css('stroke-linejoin', 'round')}</Stroke></PolygonSymbolizer>`
// outline width by zoom: hairline far away (thousands of plots), wide close up where the status has to be read
const statusWidth = `<CssParameter name="stroke-width"><ogc:Function name="Categorize"><ogc:Function name="env"><ogc:Literal>wms_scale_denominator</ogc:Literal><ogc:Literal>8600</ogc:Literal></ogc:Function><ogc:Literal>2.8</ogc:Literal><ogc:Literal>2133</ogc:Literal><ogc:Literal>2.2</ogc:Literal><ogc:Literal>4300</ogc:Literal><ogc:Literal>1.5</ogc:Literal><ogc:Literal>8600</ogc:Literal><ogc:Literal>1.0</ogc:Literal><ogc:Literal>17000</ogc:Literal><ogc:Literal>0.6</ogc:Literal><ogc:Literal>34000</ogc:Literal><ogc:Literal>0.3</ogc:Literal></ogc:Function></CssParameter>`
const eqUse = (column, value) => `<ogc:PropertyIsEqualTo><ogc:PropertyName>${column}</ogc:PropertyName><ogc:Literal>${value}</ogc:Literal></ogc:PropertyIsEqualTo>`

function statusStyle(name, title) {
  const status = Object.fromEntries(DSS_THEMES.status.classes.map(({ key, color }) => [key, color]))
  const fill = [
    colourRule('Park and open space', 'Park and open space', `<ogc:Filter>${natureIs('park')}</ogc:Filter>`, fillOnly(PARK_GREEN)),
    colourRule('Green belt', 'Green belt', `<ogc:Filter>${natureIs('green-belt')}</ogc:Filter>`, fillOnly(GREEN_BELT)),
    colourRule('Public land', 'Public land (schools, roads, utilities...): no use, no status', `<ogc:Filter><ogc:And><ogc:Not>${isProperty}</ogc:Not><ogc:Not>${isGreenLand}</ogc:Not></ogc:And></ogc:Filter>`, fillOnly(PUBLIC_LAND_COLOR)),
    ...LADDER.map((sub) => colourRule(sub, `Residential: ${sub}`, `<ogc:Filter>${notPublic(`<ogc:And>${eqUse('use_group', 'Residential')}${eqUse('sub_use', sub)}</ogc:And>`)}</ogc:Filter>`, fillOnly(SUB_USE_COLORS[sub]))),
    colourRule('Residential', 'Residential, group not stated', `<ogc:Filter>${notPublic(`<ogc:And>${eqUse('use_group', 'Residential')}<ogc:Not><ogc:Or>${LADDER.map((sub) => eqUse('sub_use', sub)).join('')}</ogc:Or></ogc:Not></ogc:And>`)}</ogc:Filter>`, fillOnly(USE_GROUP_COLORS.Residential)),
    ...['Group housing', 'Commercial', 'Institutional', 'Mixed use'].map((group) => colourRule(group, group, `<ogc:Filter>${notPublic(eqUse('use_group', group))}</ogc:Filter>`, fillOnly(USE_GROUP_COLORS[group]))),
    colourRule('Use not stated', 'Use not stated', '<ElseFilter/>', fillOnly(USE_GROUP_COLORS['Use not stated'])),
  ]
  const outline = [
    colourRule('Not a property', 'Public land and green land: plain outline', `<ogc:Filter><ogc:Not>${isProperty}</ogc:Not></ogc:Filter>`, strokeOnly('#5b6770', statusWidth)),
    colourRule('Allotted', 'Allotted', `<ogc:Filter>${notPublic(`<ogc:Or>${equals('status', 'Alloted')}${equals('status', 'Allotted')}</ogc:Or>`)}</ogc:Filter>`, strokeOnly(status.allotted, statusWidth)),
    colourRule('Vacant', 'Vacant', `<ogc:Filter>${notPublic(equals('status', 'Vacant'))}</ogc:Filter>`, strokeOnly(status.vacant, statusWidth)),
    colourRule('Status not recorded', 'Status not recorded', `<ogc:Filter>${notPublic(blank('status'))}</ogc:Filter>`, strokeOnly(MISSING_LINE, statusWidth)),
    colourRule('Other status', 'Other status', '<ElseFilter/>', strokeOnly(status.other, statusWidth)),
  ]
  const sld = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by geoserver/tools/make_plot_styles.mjs from apps/dashboard/src/config (dssThemes.js, plotUseColors.js). Do not edit by hand. Fill = use, outline = status. -->
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer><Name>Planning:vrindavan_layout</Name><UserStyle><Name>${name}</Name><Title>${title}</Title>
    <FeatureTypeStyle>
${fill.join('\n')}
    </FeatureTypeStyle>
    <FeatureTypeStyle>
${outline.join('\n')}
    </FeatureTypeStyle>
    <FeatureTypeStyle>
      <Rule><Name>Plot edge</Name><Title>Plot edge</Title><PolygonSymbolizer><Stroke>${css('stroke', '#3a3a3a')}${edgeWidth}</Stroke></PolygonSymbolizer></Rule>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
${label('category', '<MinScaleDenominator>2133</MinScaleDenominator><MaxScaleDenominator>4300</MaxScaleDenominator>', 10)}
${label('plot_no_', '<MaxScaleDenominator>2133</MaxScaleDenominator>', 11)}
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
`
  writeFileSync(new URL(`../styles/planning/${name}.sld`, import.meta.url), sld)
  console.log('written', name)
}
// A NEW style name, so the live 'vrindavan_layout_status' is never overwritten: the dashboard switches to this one only after the database
// columns and this style are in place, and switches back by changing one name. A new name also means new request URLs, so no old cached
// map picture (nginx, GeoWebCache, browser) can show the old colours.
statusStyle('vrindavan_layout_status_use', 'Plots by allotment status: fill = use, outline = status')

// DEFAULT style of the layer (what every client sees without asking): by scheme when zoomed out, by property type close up.
// Built from the two styles above and below, switching at 1:8600 (web-map zoom 16). Run make_scheme_style.mjs first.
const CLOSE = '<MaxScaleDenominator>8600</MaxScaleDenominator>'
const FAR = '<MinScaleDenominator>8600</MinScaleDenominator>'
const sld = (name) => readFileSync(new URL(`../styles/planning/${name}.sld`, import.meta.url), 'utf8')
const passes = (text) => text.match(/<FeatureTypeStyle>[\s\S]*?<\/FeatureTypeStyle>/g)
// the scale limit goes right after the filter of every colour rule
const limit = (pass, scale) => pass.replace(/(<\/ogc:Filter>|<ElseFilter\/>)/g, `$1${scale}`)
const [schemeColours] = passes(sld('vrindavan_layout_scheme'))
const [typeColours, typeLabels] = passes(sld('vrindavan_layout_type'))
writeFileSync(new URL('../styles/planning/vrindavan_layout_default.sld', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by geoserver/tools/make_plot_styles.mjs. Do not edit by hand. -->
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer><Name>Planning:vrindavan_layout</Name><UserStyle><Name>vrindavan_layout_default</Name><Title>Vrindavan plots</Title>
    ${limit(schemeColours, FAR)}
    ${limit(typeColours, CLOSE)}
    ${typeLabels}
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
`)
console.log('written vrindavan_layout_default')

// CONTEXT style: the plots that a DSS analysis or the Masterplan leaves uncoloured. They must stay readable on satellite
// imagery and on coloured fills, without competing with the highlighted plots: a pale veil, a white edge on a thin dark
// casing (so it shows on light and dark ground), the plot number close up. The edge grows with the zoom.
const edge = (casing, line) => `<PolygonSymbolizer><Stroke>${css('stroke', '#0b1620')}${css('stroke-opacity', 0.4)}${css('stroke-width', casing)}</Stroke></PolygonSymbolizer><PolygonSymbolizer><Stroke>${css('stroke', '#ffffff')}${css('stroke-opacity', 0.9)}${css('stroke-width', line)}</Stroke></PolygonSymbolizer>`
const greenWash = [['Park and open space', 'park', PARK_GREEN], ['Green belt', 'green-belt', GREEN_BELT]].map(([text, nature, color]) => `<Rule><Name>${text} as context</Name><ogc:Filter>${natureIs(nature)}</ogc:Filter>${symbol(color)}</Rule>`).join('')
const veil = `<PolygonSymbolizer><Fill>${css('fill', '#ffffff')}${css('fill-opacity', 0.14)}</Fill></PolygonSymbolizer>`
writeFileSync(new URL('../styles/planning/vrindavan_layout_outline.sld', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by geoserver/tools/make_plot_styles.mjs. Do not edit by hand. Plots as context while a DSS analysis or the Masterplan supplies the colour. -->
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer><Name>Planning:vrindavan_layout</Name><UserStyle><Name>vrindavan_layout_outline</Name><Title>Plots as context</Title>
    <FeatureTypeStyle>
      <Rule><Name>Plots, far</Name><MinScaleDenominator>8600</MinScaleDenominator>${veil}${edge(0.8, 0.35)}</Rule>
      <Rule><Name>Plots</Name><MinScaleDenominator>2133</MinScaleDenominator><MaxScaleDenominator>8600</MaxScaleDenominator>${veil}${edge(1.6, 0.8)}</Rule>
      <Rule><Name>Plots, close</Name><MaxScaleDenominator>2133</MaxScaleDenominator>${veil}${edge(2.2, 1.2)}</Rule>
      ${greenWash}
    </FeatureTypeStyle>
    <FeatureTypeStyle>
${label('plot_no_', '<MaxScaleDenominator>3000</MaxScaleDenominator>', 10)}
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
`)
console.log('written vrindavan_layout_outline')
