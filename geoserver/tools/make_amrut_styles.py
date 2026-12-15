"""Make the AMRUT-colour versions of the Masterplan and the layout land use styles from the styles that are live now.

    python -I geoserver/tools/make_amrut_styles.py

Reads geoserver/amrut/amrut-symbols.json (colours sampled from the AMRUT "Design & Standards" PDF, Table 10) and writes NEW styles next to the old ones:
    masterplan2031_lucknow_amrut.sld / _amrut_geom.sld     vr_landuse_amrut.sld / _amrut_geom.sld
Only the class fill colours change (and, for the Masterplan, the pattern of the standard (its own symbol picture) over the colour when zoomed in, scale 1:4300 and closer).
Opacity ramps, outlines, scale rules and labels are copied from the old styles, so the old styles stay as the undo. The labels styles are reused.
Classes the standard has no symbol for (Undefined area, NIL, Road Buffer, Prohibited area, Existing Structure, Encroachment) keep their old colour.
"""
import json, re, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parents[2]; ST = ROOT / 'geoserver/styles/planning'
data = json.load(open(ROOT / 'geoserver/amrut/amrut-symbols.json', encoding='utf-8'))
TILE_SIZE = 36   # pixel height of the pattern picture on the map (the picture is 130 x 56: about 2.3 : 1)
def transform(src, dst, prop, mapping, new_name, title, hatch):
    text = (ST / src).read_text(encoding='utf-8')
    text = re.sub(r'<Name>[^<]*</Name><Title>[^<]*</Title>', lambda m: f'<Name>{new_name}</Name><Title>{title}</Title>', text, count=1) if '<UserStyle>' in text else text
    text = re.sub(r'(<UserStyle><Name>)[^<]*(</Name><Title>)[^<]*(</Title>)', lambda m: f'{m.group(1)}{new_name}{m.group(2)}{title}{m.group(3)}', text, count=1)
    changed, hatches = 0, []
    def fix(m):
        nonlocal changed
        rule = m.group(0)
        lit = re.search(r'PropertyName>\s*' + prop + r'\s*</[^>]*>\s*<[^>]*Literal>([^<]*)<', rule, re.I)
        if not lit or 'PolygonSymbolizer' not in rule: return rule
        info = mapping.get(lit.group(1).strip())
        if not info or not info.get('color'): return rule
        rule = re.sub(r'(name="fill">)#[0-9a-fA-F]{6}', lambda x: x.group(1) + info['color'], rule, count=1); changed += 1
        if info.get('cls') == 'Health Services':   # same colour as Educational in the standard: told apart by a dashed outline
            rule = re.sub(r'(<Stroke>)(<CssParameter name="stroke">)', r'\1<CssParameter name="stroke-dasharray">4 2</CssParameter>\2', rule, count=1) if 'stroke-dasharray' not in rule else rule
        tile = info.get('tile')
        if hatch and tile:
            f = re.search(r'<ogc:Filter>.*?</ogc:Filter>', rule, re.S).group(0)
            code = tile.split('/')[-1][:-4]   # the pattern is the symbol of the standard itself: tiles/<code>.png, uploaded as amrut/<code>.png
            hatches.append(f'      <Rule><Name>{lit.group(1).strip()} (AMRUT pattern)</Name>{f}<MaxScaleDenominator>4300</MaxScaleDenominator><PolygonSymbolizer><Fill><GraphicFill><Graphic><ExternalGraphic><OnlineResource xmlns:xlink="http://www.w3.org/1999/xlink" xlink:type="simple" xlink:href="amrut/{code}.png"/><Format>image/png</Format></ExternalGraphic><Size>{TILE_SIZE}</Size></Graphic></GraphicFill></Fill></PolygonSymbolizer></Rule>')
        return rule
    text = re.sub(r'<Rule>.*?</Rule>', fix, text, flags=re.S)
    if hatches:   # the hatches go at the end of the first feature type style, over the class colours
        i = text.index('</FeatureTypeStyle>'); text = text[:i] + '\n'.join(hatches) + '\n    ' + text[i:]
    (ST / dst).write_text(text, encoding='utf-8'); return changed, len(hatches)
mp, lu = data['mapping']['masterplan'], data['mapping']['landuse']
for src, dst, nm in (('masterplan2031_lucknow_v2.sld', 'masterplan2031_lucknow_amrut.sld', 'masterplan2031_lucknow_amrut'), ('masterplan2031_lucknow_v2_geom.sld', 'masterplan2031_lucknow_amrut_geom.sld', 'masterplan2031_lucknow_amrut_geom')):
    print(dst, transform(src, dst, 'type', mp, nm, 'Masterplan 2031 (AMRUT colours)', True))
# ---- the sector land use (layer vrindavan_landuse): one rule per AMRUT symbol, from geoserver/amrut/landuse-resolution.json (tools/resolve_landuse_symbols.py)
from xml.sax.saxutils import escape
res = json.load(open(ROOT / 'geoserver/amrut/landuse-resolution.json', encoding='utf-8'))
codes = {o['code']: o for o in json.load(open(ROOT / 'geoserver/amrut/amrut-codes.json', encoding='utf-8'))}
def eq(field, value):
    return f'<ogc:PropertyIsNull><ogc:PropertyName>{field}</ogc:PropertyName></ogc:PropertyIsNull>' if value is None else f'<ogc:PropertyIsEqualTo><ogc:PropertyName>{field}</ogc:PropertyName><ogc:Literal>{escape(value)}</ogc:Literal></ogc:PropertyIsEqualTo>'
def combo(o): return '<ogc:And>' + eq('landuse', o['landuse']) + eq('class', o['cls_col']) + eq('subclass', o['subclass']) + eq('code', o['code_col']) + '</ogc:And>'
groups = {}
for o in res:
    if o['symbol']: groups.setdefault(o['symbol'], []).append(o)
legend = []
def landuse_style(src, dst, name, title):
    text = (ST / src).read_text(encoding='utf-8'); rules = re.findall(r'<Rule>.*?</Rule>', text, re.S)
    template = next(r for r in rules if '<Name>Residential</Name>' in r)
    fill = re.search(r'<Fill>.*?</Fill>', template, re.S).group(0); stroke = re.search(r'<Stroke>.*?</Stroke>', template, re.S).group(0)
    labels = [r for r in rules if 'TextSymbolizer' in r]; not_recorded = next(r for r in rules if '<ElseFilter' in r)
    out, patterns = [], []
    for sym, items in sorted(groups.items(), key=lambda kv: (codes[kv[0]]['cls'] if kv[0] in codes else kv[0][6:], kv[0])):
        c = codes.get(sym); colour = (c['color'] or '#ffffff') if c else classes[sym[6:]]; label = items[0]['label'] if not c else c['sub']   # a plain white symbol (Township) stays white, as printed
        filt = '<ogc:Filter><ogc:Or>' + ''.join(combo(o) for o in items) + '</ogc:Or></ogc:Filter>' if len(items) > 1 else '<ogc:Filter>' + combo(items[0]) + '</ogc:Filter>'
        sym_fill = re.sub(r'(name="fill">)#[0-9a-fA-F]{6}', lambda m: m.group(1) + colour, fill, count=1)
        sym_stroke = stroke + ('<CssParameter name="stroke-dasharray">4 2</CssParameter>' if False else '')
        out.append(f'      <Rule><Name>{escape(items[0]["cls"] + ": " + label)}</Name><Title>{escape(label)}</Title>{filt}<PolygonSymbolizer>{sym_fill}{sym_stroke}</PolygonSymbolizer></Rule>')
        if c and not c['solid']:
            patterns.append(f'      <Rule><Name>{escape(label)} (AMRUT pattern)</Name>{filt}<MaxScaleDenominator>4300</MaxScaleDenominator><PolygonSymbolizer><Fill><GraphicFill><Graphic><ExternalGraphic><OnlineResource xmlns:xlink="http://www.w3.org/1999/xlink" xlink:type="simple" xlink:href="amrut/{sym}.png"/><Format>image/png</Format></ExternalGraphic><Size>{TILE_SIZE}</Size></Graphic></GraphicFill></Fill></PolygonSymbolizer></Rule>')
    head = text[:text.index('<Rule>')]; head = re.sub(r'(<UserStyle><Name>)[^<]*(</Name><Title>)[^<]*(</Title>)', lambda m: f'{m.group(1)}{name}{m.group(2)}{title}{m.group(3)}', head, count=1)
    tail = text[text.rindex('</Rule>') + len('</Rule>'):]
    pathlib.Path(ST / dst).write_text(head + '\n'.join(out + patterns + [not_recorded] + labels) + tail, encoding='utf-8')
    return len(out), len(patterns)
classes = data['classColors']
for src, dst, nm in (('vr_landuse.sld', 'vr_landuse_amrut.sld', 'vr_landuse_amrut'), ('vr_landuse_geom.sld', 'vr_landuse_amrut_geom.sld', 'vr_landuse_amrut_geom')):
    print(dst, landuse_style(src, dst, nm, 'Land use, all sectors (AMRUT symbols)'))
# the legend of the sector land use: the symbols in use, by class
by_class = collections.OrderedDict()
for sym, items in sorted(groups.items(), key=lambda kv: ((codes[kv[0]]['cls'] if kv[0] in codes else kv[0][6:]), kv[0])):
    c = codes.get(sym); cls_name = c['cls'] if c else sym[6:]
    by_class.setdefault(cls_name, []).append(dict(label=(c['sub'] if c else cls_name), code=sym if c else None, color=((c['color'] or '#ffffff') if c else classes[cls_name]), polygons=sum(i['n'] for i in items), ha=round(sum(i['ha'] for i in items), 1)))
LANDUSE_LEGEND = [dict(cls=k, color=classes.get(k), rows=v) for k, v in by_class.items()]

# the same colours for the dashboard legend (apps/dashboard/src/config/amrutColors.js, generated: do not edit by hand)
js = ['// Generated by geoserver/tools/make_amrut_styles.py from geoserver/amrut/amrut-symbols.json. Do not edit by hand.',
      '// Value of the table column -> AMRUT colour (null: the standard has no symbol, the old colour stays). Used only while AMRUT_STYLES is on.',
      'export const AMRUT_MASTERPLAN = ' + json.dumps({k: v['color'] for k, v in mp.items()}, indent=2),
      'export const AMRUT_LANDUSE = ' + json.dumps({k: v['color'] for k, v in lu.items()}, indent=2),
      '// Value of the table column -> code of its AMRUT symbol (the picture is apps/dashboard/src/assets/amrut/<code>.png), shown in the legend',
      '// The sector land use legend: the symbols in use, by class (generated from landuse-resolution.json). code = picture in assets/amrut, null = flat class colour.',
      'export const AMRUT_LANDUSE_LEGEND = ' + json.dumps(LANDUSE_LEGEND, indent=1, ensure_ascii=False),
      'export const AMRUT_MASTERPLAN_SYMBOL = ' + json.dumps({k: v['code'] for k, v in mp.items() if v.get('swatch')}, indent=2), '']
(ROOT / 'apps/dashboard/src/config/amrutColors.js').write_text('\n'.join(js), encoding='utf-8')

# the symbol pictures the legend shows (the standard's own symbols, as printed)
import shutil
assets = ROOT / 'apps/dashboard/src/assets/amrut'; assets.mkdir(parents=True, exist_ok=True)
for old in assets.glob('*.png'): old.unlink()
for v in mp.values():
    if v.get('swatch'): shutil.copyfile(ROOT / 'geoserver/amrut' / v['swatch'], assets / (v['code'] + '.png'))
for sym in groups:
    if sym in codes: shutil.copyfile(ROOT / 'geoserver/amrut/swatches' / (sym + '.png'), assets / (sym + '.png'))
print(len(list(assets.glob('*.png'))), 'legend pictures')
