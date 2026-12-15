"""Make the amenity icons (SVG), the three GeoServer styles for the amenities layer and the dashboard's icon list.

    python -I geoserver/tools/make_amenity_assets.py

Icons: a round badge in the category colour with a white picture (school book, hospital cross, bank, post, petrol pump, worship, hotel bed, bus, shield, stadium, star, house).
Styles (workspace Planning, layer vrindavan_amenities): vr_amenities (icons + names), vr_amenities_geom (icons), vr_amenities_labels (names): the dashboard asks for the _geom and the _labels style.
The icons are uploaded to GeoServer as styles/amenities/<slug>.svg and also used by the dashboard (legend and checkboxes), so the list and the map show the same picture.
"""
import json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parents[2]
G = {
 'education': '<path d="M4.8 7.6c2.2-1.1 4.6-1.1 7.2.2v9.8c-2.6-1.3-5-1.3-7.2-.2zM19.2 7.6c-2.2-1.1-4.6-1.1-7.2.2v9.8c2.6-1.3 5-1.3 7.2-.2z"/>',
 'hospital': '<path d="M10.4 5.5h3.2v4.9h4.9v3.2h-4.9v4.9h-3.2v-4.9H5.5v-3.2h4.9z"/>',
 'bank': '<path d="M12 5.2 4.8 9.2h14.4zM6.4 10.4h2.1v6.1H6.4zM10.95 10.4h2.1v6.1h-2.1zM15.5 10.4h2.1v6.1h-2.1zM4.8 17.4h14.4v1.9H4.8z"/>',
 'post': '<rect x="5" y="7.6" width="14" height="9.2" rx="1.2" fill="none" stroke="#fff" stroke-width="1.7"/><path d="M5.6 8.4 12 13.1l6.4-4.7" fill="none" stroke="#fff" stroke-width="1.7"/>',
 'petrol': '<path d="M6.8 5.8h6.4v12.4H6.8z"/><path d="M8.3 7.3v3.2h3.4V7.3z" fill="COLOR"/><path d="M14.2 9.4l2.3 2.2v5.1a1.1 1.1 0 0 0 2.2 0v-5.2l-2.6-2.4" fill="none" stroke="#fff" stroke-width="1.6"/>',
 'religious': '<path d="M12 4.8c-.8 1.9-4.7 3.2-4.7 7.2h9.4c0-4-3.9-5.3-4.7-7.2zM6.8 12.9h10.4v5.3H6.8z"/><rect x="11" y="14.4" width="2" height="3.8" fill="COLOR"/>',
 'hotel': '<path d="M4.8 17.6V8.2h1.9v4.1H17v-1.9c1.3 0 2.2.9 2.2 2.2v5z"/><circle cx="8.9" cy="10.4" r="1.5"/>',
 'bus': '<rect x="6" y="5.6" width="12" height="10.4" rx="2"/><rect x="7.5" y="7.2" width="9" height="3.6" rx=".6" fill="COLOR"/><circle cx="9" cy="17.6" r="1.4"/><circle cx="15" cy="17.6" r="1.4"/>',
 'police-fire': '<path d="M12 4.9 6.3 7.1v4.4c0 3.5 2.4 5.9 5.7 7.3 3.3-1.4 5.7-3.8 5.7-7.3V7.1z"/>',
 'government': '<path d="M12 4.9 4.8 9.6h14.4zM6.2 10.6h11.6V18H6.2z"/><rect x="10.7" y="13" width="2.6" height="5" fill="COLOR"/>',
 'community': '<circle cx="9" cy="8.6" r="2.3"/><circle cx="15.2" cy="8.6" r="2.3"/><path d="M4.6 17.2c0-2.8 1.9-4.6 4.4-4.6s4.4 1.8 4.4 4.6zM10.8 17.2c0-2.8 1.9-4.6 4.4-4.6s4.4 1.8 4.4 4.6z"/>',
 'stadium': '<ellipse cx="12" cy="12" rx="7" ry="4.6" fill="none" stroke="#fff" stroke-width="1.9"/><ellipse cx="12" cy="12" rx="3" ry="1.6"/>',
 'landmark': '<path d="m12 4.9 2 4.2 4.6.6-3.4 3.2.9 4.6-4.1-2.3-4.1 2.3.9-4.6L5.4 9.7l4.6-.6z"/>',
 'utility': '<path d="M13.2 4.8 7.2 13h4.2l-.9 6.2 6.3-8.4h-4.3z"/>',
 'toilet': '<circle cx="12" cy="7.2" r="1.7"/><path d="M9.2 10h5.6l1.1 4.6h-1.9V19h-1.7v-3.1h-1.6V19H8.9v-4.4H7.9z"/>',
 'generic': '<circle cx="12" cy="12" r="3.4"/>',
}
CATEGORIES = {  # category in the table -> (icon, colour); colours follow the AMRUT classes where the standard has one, never green
 'Education': ('education', '#312f7e'), 'Hospital / health': ('hospital', '#004d94'), 'ATM / Bank': ('bank', '#0073b5'), 'Post office': ('post', '#0073b5'),
 'Police / fire': ('police-fire', '#0073b5'), 'Fire station': ('police-fire', '#0073b5'), 'Government office': ('government', '#0073b5'), 'Community centre': ('community', '#0073b5'),
 'Religious place': ('religious', '#e27492'), 'Hotel': ('hotel', '#ed765e'), 'Petrol pump': ('petrol', '#f09621'), 'Bus stop': ('bus', '#927846'), 'Metro': ('bus', '#927846'),
 'Stadium': ('stadium', '#00ad9d'), 'Landmark': ('landmark', '#7e57c2'), 'Electric substation': ('utility', '#da8e5e'), 'Communication tower': ('utility', '#da8e5e'),
 'Community toilet': ('toilet', '#7b858f'), 'Graveyard': ('generic', '#7b858f'),
}
SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="11.1" fill="{color}" stroke="#fff" stroke-width="1.8"/><g fill="#fff">{glyph}</g></svg>\n'
made = {}
for category, (slug, color) in CATEGORIES.items():
    name = f"{slug}-{color[1:]}"            # one file per picture and colour: two kinds can share a picture with another colour
    glyph = G[slug].replace('COLOR', color)
    for target in (ROOT / 'geoserver/amenities/icons', ROOT / 'apps/dashboard/src/assets/amenities'):
        target.mkdir(parents=True, exist_ok=True); (target / f'{name}.svg').write_text(SVG.format(color=color, glyph=glyph), encoding='utf-8')
    made[category] = name
DEFAULT = 'generic-546e7a'
for target in (ROOT / 'geoserver/amenities/icons', ROOT / 'apps/dashboard/src/assets/amenities'):
    (target / f'{DEFAULT}.svg').write_text(SVG.format(color='#546e7a', glyph=G['generic']), encoding='utf-8')
# ---- styles
HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.0.0">\n  <NamedLayer><Name>Planning:vrindavan_amenities</Name><UserStyle><Name>{name}</Name><Title>{title}</Title>\n    <FeatureTypeStyle>\n'
TAIL = '    </FeatureTypeStyle>\n  </UserStyle></NamedLayer>\n</StyledLayerDescriptor>\n'
MAXSCALE = 80000      # icons at every zoom of the Yojana (about zoom 12 and closer)
# the icon grows as you zoom in: 12 px at 1:9000 (zoom 16), 15 px at 1:4300 (zoom 17), 19 px at 1:2133 (zoom 18), 24 px at 1:1000 (zoom 19), 30 px beyond.
# An SVG is drawn fresh at every size, so it stays sharp. (Categorize: below the first number the first size, then one size per step.)
SIZE = ('<ogc:Function name="Categorize"><ogc:Function name="env"><ogc:Literal>wms_scale_denominator</ogc:Literal><ogc:Literal>1000</ogc:Literal></ogc:Function>'
        '<ogc:Literal>30</ogc:Literal><ogc:Literal>1000</ogc:Literal><ogc:Literal>24</ogc:Literal><ogc:Literal>2133</ogc:Literal><ogc:Literal>19</ogc:Literal>'
        '<ogc:Literal>4300</ogc:Literal><ogc:Literal>15</ogc:Literal><ogc:Literal>9000</ogc:Literal><ogc:Literal>12</ogc:Literal><ogc:Literal>20000</ogc:Literal><ogc:Literal>10</ogc:Literal></ogc:Function>')
def icon_rule(title, flt, icon):
    return (f'      <Rule><Name>{title}</Name><Title>{title}</Title>{flt}<MaxScaleDenominator>{MAXSCALE}</MaxScaleDenominator><PointSymbolizer><Graphic>'
            f'<ExternalGraphic><OnlineResource xlink:type="simple" xlink:href="amenities/{icon}.svg"/><Format>image/svg+xml</Format></ExternalGraphic><Size>{SIZE}</Size></Graphic></PointSymbolizer></Rule>\n')
eq = lambda c: f'<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>{c.replace("&", "&amp;")}</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>'
icons = ''.join(icon_rule(c.replace('&', '&amp;'), eq(c), made[c]) for c in CATEGORIES)
icons += (f'      <Rule><Name>Other</Name><Title>Other</Title><ElseFilter/><MaxScaleDenominator>{MAXSCALE}</MaxScaleDenominator><PointSymbolizer><Graphic>'
          f'<ExternalGraphic><OnlineResource xlink:type="simple" xlink:href="amenities/{DEFAULT}.svg"/><Format>image/svg+xml</Format></ExternalGraphic><Size>{SIZE}</Size></Graphic></PointSymbolizer></Rule>\n')
labels = ('      <Rule><Name>Names</Name><Title>Names</Title><MaxScaleDenominator>1500</MaxScaleDenominator><TextSymbolizer><Label><ogc:PropertyName>name</ogc:PropertyName></Label>'
          '<Font><CssParameter name="font-family">SansSerif</CssParameter><CssParameter name="font-size">10</CssParameter><CssParameter name="font-weight">bold</CssParameter></Font>'
          '<LabelPlacement><PointPlacement><AnchorPoint><AnchorPointX>0.5</AnchorPointX><AnchorPointY>1</AnchorPointY></AnchorPoint><Displacement><DisplacementX>0</DisplacementX><DisplacementY>-14</DisplacementY></Displacement></PointPlacement></LabelPlacement>'
          '<Halo><Radius>2</Radius><Fill><CssParameter name="fill">#ffffff</CssParameter></Fill></Halo><Fill><CssParameter name="fill">#1c2b36</CssParameter></Fill>'
          '<Priority>300</Priority><VendorOption name="group">yes</VendorOption><VendorOption name="spaceAround">3</VendorOption></TextSymbolizer></Rule>\n')
for name, title, body in (('vr_amenities', 'Amenities (icons and names)', icons + labels), ('vr_amenities_geom', 'Amenities (icons)', icons), ('vr_amenities_labels', 'Amenities (names)', labels)):
    (ROOT / f'geoserver/styles/planning/{name}.sld').write_text(HEAD.format(name=name, title=title) + body + TAIL, encoding='utf-8')
# ---- dashboard: which icon file shows each category
js = ['// Generated by geoserver/tools/make_amenity_assets.py. Do not edit by hand.', '// category in the table -> the icon file (apps/dashboard/src/assets/amenities/<file>.svg), the same picture the map server draws',
      'export const AMENITY_ICON_FILE = ' + json.dumps(made, indent=2), f"export const AMENITY_DEFAULT_ICON = '{DEFAULT}'", '']
(ROOT / 'apps/dashboard/src/config/amenityIcons.js').write_text('\n'.join(js), encoding='utf-8')
print(len(made), 'categories,', len(set(made.values())) + 1, 'icon files')
