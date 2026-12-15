"""Merge the cut-out symbols (amrut-codes.json) into the main dictionary geoserver/amrut/amrut-symbols.json: class colours, "solid" flags,
and, for every Masterplan type that has an AMRUT sub-class, its own symbol colour, picture and map tile.

    python -I geoserver/tools/build_amrut_dictionary.py        (run after extract_amrut_swatches.py, before make_amrut_styles.py)
"""
import json, collections, pathlib
from PIL import Image
OUT = pathlib.Path(__file__).resolve().parents[2] / 'geoserver/amrut'
codes = json.load(open(OUT / 'amrut-codes.json', encoding='utf-8')); by = {o['code']: o for o in codes}
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
for o in codes:   # solid = (almost) one flat colour: there is no pattern to draw
    px = list(Image.open(OUT / o['swatch']).convert('RGB').getdata()); m = hx(o['color']) if o['color'] else (255, 255, 255)
    o['solid'] = sum(1 for p in px if sum(abs(a - b) for a, b in zip(p, m)) > 90) / len(px) < 0.06
d = json.load(open(OUT / 'amrut-symbols.json', encoding='utf-8'))
cls = collections.defaultdict(list)
for o in codes: cls[o['cls']].append(o)
new = {}
for k, rs in cls.items():   # class colour = the flat symbol of the class when it has one, else the commonest colour
    solid = [o for o in rs if o['solid'] and o['color']]
    new[k] = solid[0]['color'] if solid else collections.Counter(o['color'] for o in rs if o['color']).most_common(1)[0][0]
mean = lambda a, b: '#%02x%02x%02x' % tuple((int(a[i:i + 2], 16) + int(b[i:i + 2], 16)) // 2 for i in (1, 3, 5))
new['Mixed'] = mean(new['Residential'], new['Commercial']); new['Recreational'] = by['17-02']['color']; new['Others'] = '#d0d0d0'; new['Water Bodies'] = by['05-06']['color']
d['classColors'] = new; d['subClasses'] = codes
for t, v in d['mapping']['masterplan'].items():
    c = v.get('code')
    if v.get('cls') and c in by:
        v.update(sub=by[c]['sub'], swatch=by[c]['swatch'], tile=None if by[c]['solid'] else f'tiles/{c}.png', color=by[c]['color'])
    elif v.get('cls'): print('not in the dictionary:', t, c)
for t, v in d['mapping']['landuse'].items():
    if v.get('cls'): v['color'] = new.get(v['cls'], v.get('color'))
d['source'] = 'AMRUT Design & Standards, Table 10 (PDF pp.27-33) and Table 9 (p.26); symbols cut from the PDF by geoserver/tools/extract_amrut_swatches.py'
d['method'] = 'swatches/ = the symbols as printed; tiles/ = the same with white made transparent (the map pattern); class colour = the flat symbol of the class (Mixed = mean of Residential and Commercial, Recreational = Park, Water Bodies = Lake, Others = neutral grey)'
json.dump(d, open(OUT / 'amrut-symbols.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
json.dump(codes, open(OUT / 'amrut-codes.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(len(codes), 'sub-classes;', sum(o['solid'] for o in codes), 'solid;', sum(1 for v in d['mapping']['masterplan'].values() if v.get('tile')), 'Masterplan types with a pattern')
