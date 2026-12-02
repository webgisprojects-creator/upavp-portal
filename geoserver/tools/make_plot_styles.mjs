// Writes the zoomed-in plot styles (by property type, by allotment status) from the dashboard's colour list, so the map,
// the chart and the DSS use the same colours.   node geoserver/tools/make_plot_styles.mjs
import { writeFileSync } from 'node:fs'
import { DSS_THEMES } from '../../apps/dashboard/src/config/dssThemes.js'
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
const symbol = (color) =>
  `<PolygonSymbolizer><Fill>${css('fill', color)}${sldFillOpacity('plots')}</Fill><Stroke>${css('stroke', '#3a3a3a')}${css('stroke-width', 0.7)}</Stroke></PolygonSymbolizer>`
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
    // by allotment status, public land has no status: it is drawn in one neutral colour (rule below) and kept out of the others
    if (themeId === 'status' && filter.startsWith('<ogc:Filter>')) {
      filter = filter.replace('<ogc:Filter>', '<ogc:Filter><ogc:And><ogc:PropertyIsNull><ogc:PropertyName>nature</ogc:PropertyName></ogc:PropertyIsNull>').replace('</ogc:Filter>', '</ogc:And></ogc:Filter>')
    }
    return `      <Rule><Name>${text}</Name><Title>${text}</Title>${filter}${missing ? hatched() : symbol(color)}</Rule>`
  })
  if (themeId === 'status') {
    rules.unshift(`      <Rule><Name>Public land, no status</Name><Title>Public land (parks, schools, roads...): no status</Title><ogc:Filter><ogc:Not><ogc:PropertyIsNull><ogc:PropertyName>nature</ogc:PropertyName></ogc:PropertyIsNull></ogc:Not></ogc:Filter>${symbol('#cfd8dc')}</Rule>`)
  }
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
style('vrindavan_layout_status', 'Plots by allotment status', 'status', 'status')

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
const veil = `<PolygonSymbolizer><Fill>${css('fill', '#ffffff')}${css('fill-opacity', 0.14)}</Fill></PolygonSymbolizer>`
writeFileSync(new URL('../styles/planning/vrindavan_layout_outline.sld', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by geoserver/tools/make_plot_styles.mjs. Do not edit by hand. Plots as context while a DSS analysis or the Masterplan supplies the colour. -->
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer><Name>Planning:vrindavan_layout</Name><UserStyle><Name>vrindavan_layout_outline</Name><Title>Plots as context</Title>
    <FeatureTypeStyle>
      <Rule><Name>Plots, far</Name><MinScaleDenominator>8600</MinScaleDenominator>${veil}${edge(0.8, 0.35)}</Rule>
      <Rule><Name>Plots</Name><MinScaleDenominator>2133</MinScaleDenominator><MaxScaleDenominator>8600</MaxScaleDenominator>${veil}${edge(1.6, 0.8)}</Rule>
      <Rule><Name>Plots, close</Name><MaxScaleDenominator>2133</MaxScaleDenominator>${veil}${edge(2.2, 1.2)}</Rule>
    </FeatureTypeStyle>
    <FeatureTypeStyle>
${label('plot_no_', '<MaxScaleDenominator>3000</MaxScaleDenominator>', 10)}
      <VendorOption name="inclusion">mapOnly</VendorOption>
    </FeatureTypeStyle>
  </UserStyle></NamedLayer>
</StyledLayerDescriptor>
`)
console.log('written vrindavan_layout_outline')
