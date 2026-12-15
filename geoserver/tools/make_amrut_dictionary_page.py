"""Write geoserver/amrut/index.html: the visual dictionary (every code with its symbol as printed, the class colours, our mapping).

    python -I geoserver/tools/make_amrut_dictionary_page.py
"""
import json, html, pathlib
OUT = pathlib.Path(__file__).resolve().parents[2] / 'geoserver/amrut'
d = json.load(open(OUT / 'amrut-symbols.json', encoding='utf-8')); codes, mp, lu, cc = d['subClasses'], d['mapping']['masterplan'], d['mapping']['landuse'], d['classColors']
esc = html.escape
def sw(c): return '<span style="display:inline-block;width:40px;height:16px;border:1px solid #444;background:%s;vertical-align:middle"></span> <code>%s</code>' % (c or '#fff', c or '-')
def img(path, w, h): return '<img src="%s" width="%d" height="%d" style="border:1px solid #888">' % (path, w, h) if path else ''
sure = lambda v: 'yes' if v['sure'] == 'sure' else 'check' if v['sure'] == 'check' else '-'
none = 'no AMRUT symbol: old colour stays'
rows = ''.join('<tr><td><code>%s</code></td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s%s</td></tr>' % (o['code'], esc(o['cls']), esc(o['sub']), esc(o['geom']), img(o['swatch'], 104, 45), sw(o['color']), (' ' + sw(o['color2'])) if o.get('color2') else '') for o in codes)
cls = ''.join('<tr><td>%s</td><td>%s</td><td>%d</td></tr>' % (esc(k), sw(v), sum(1 for o in codes if o['cls'] == k)) for k, v in sorted(cc.items()))
mrows = ''.join('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (esc(k), esc(v['cls'] or none), v.get('code') or '', img(v.get('swatch'), 90, 39), sure(v)) for k, v in mp.items())
lrows = ''.join('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (esc(k), esc(v['cls'] or none), sw(v['color']), sure(v)) for k, v in lu.items())
(OUT / 'index.html').write_text('''<!doctype html><meta charset="utf-8"><title>AMRUT symbology dictionary</title>
<style>body{font:14px system-ui;margin:24px;max-width:1150px}table{border-collapse:collapse;margin:8px 0 28px}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left;vertical-align:middle}</style>
<h1>AMRUT symbology dictionary</h1>
<p>Source: AMRUT "Formulation of GIS based Master Plan: Design &amp; Standards", Table 10 (urban land use, PDF pp.16-22) and Table 9 (water bodies). The pictures are the symbols as printed. How it is used: <code>docs/amrut-symbology.md</code>.</p>
<h2>1. Class colours (%d classes)</h2><table><tr><th>Class</th><th>Colour</th><th>Sub-classes</th></tr>%s</table>
<h2>2. All %d sub-class symbols</h2><table><tr><th>Code</th><th>Class</th><th>Sub-class</th><th>Geometry</th><th>Symbol (as printed)</th><th>Colours</th></tr>%s</table>
<h2>3. Masterplan 2031 types to AMRUT</h2><table><tr><th>Masterplan type</th><th>AMRUT class</th><th>Code</th><th>Symbol</th><th>Sure?</th></tr>%s</table>
<h2>4. Layout land use to AMRUT (class level)</h2><table><tr><th>Layout land use</th><th>AMRUT class</th><th>Colour</th><th>Sure?</th></tr>%s</table>''' % (len(cc), cls, len(codes), rows, mrows, lrows), encoding='utf-8')
print('written index.html')
