"""Build the AMRUT symbol dictionary from the Design & Standards PDF: the real symbol of every sub-class, as printed.

    python -I geoserver/tools/extract_amrut_swatches.py "<path to Sub-Scheme-Design and Standards-edit.pdf>"

Writes
  geoserver/amrut/swatches/<code>.png   the symbol as printed (400 dpi, frame removed)
  geoserver/amrut/tiles/<code>.png      the same, white made transparent: the repeating pattern of the map styles
  geoserver/amrut/amrut-codes.json      code, class, sub-class, geometry, main colour, second colour, picture
Table 10 (urban land use) is on PDF pages 27-33, Table 9 (water bodies) on page 26. A row is found from its code in the Code column; its
symbol is the drawing nearest to that code. The PDF itself is not kept in the repository.
"""
import io, json, re, sys, pathlib, collections, pymupdf
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / 'geoserver/amrut'
SW, TL = OUT / 'swatches', OUT / 'tiles'; SW.mkdir(parents=True, exist_ok=True); TL.mkdir(parents=True, exist_ok=True)
CLASSES = {'05': 'Water Bodies', '06': 'Residential', '07': 'Commercial', '08': 'Industrial', '09': 'Mixed', '10': 'Educational', '11': 'Health Services',
           '12': 'Central Govt. Property', '13': 'State Govt. Property', '14': 'Railway', '15': 'Public & Semi-public', '16': 'Religious', '17': 'Recreational',
           '18': 'Public Utilities', '19': 'Solid Waste Management', '20': 'Communication', '21': 'Heritage', '22': 'Slum', '23': 'Vacant Land',
           '24': 'Transportation', '25': 'Traffic related', '26': 'Rural', '27': 'Green Areas', '28': 'Agricultural Land', '29': 'Wetlands', '30': 'Wastelands',
           '31': 'Specific Land Use', '32': 'Eco-Sensitive Areas', '33': 'Others'}
CODE = re.compile(r'^\d\d-\d\d(-\d\d)?$'); DPI = 400; SC = DPI / 72
def colours(img):
    px = [p for p in img.convert('RGB').getdata() if not (p[0] > 235 and p[1] > 235 and p[2] > 235) and not (p[0] < 70 and p[1] < 70 and p[2] < 70)]
    if not px: return None, None
    q = collections.Counter((p[0] // 16, p[1] // 16, p[2] // 16) for p in px); first = q.most_common(1)[0][0]
    mean = lambda key: '#%02x%02x%02x' % tuple(sum(p[i] for p in px if (p[0] // 16, p[1] // 16, p[2] // 16) == key) // q[key] for i in range(3))
    second = next((mean(k) for k, c in q.most_common(6)[1:] if c > len(px) * 0.12 and sum(abs(a - b) * 16 for a, b in zip(k, first)) > 70), None)
    return mean(first), second
doc = pymupdf.open(sys.argv[1]); rows = {}
for pn in list(range(26, 34)):
    page = doc[pn - 1]; image = Image.open(io.BytesIO(page.get_pixmap(dpi=DPI).tobytes('png'))).convert('RGB'); words = page.get_text('words')
    sub_y = next((w[1] for w in sorted(words, key=lambda w: w[1]) if w[4] == 'Symbol'), None)
    head = {w[4]: (w[0] + w[2]) / 2 for w in words if sub_y is not None and w[4] in ('Code', 'Class', 'Sub-Class', 'Geometry', 'Symbol') and abs(w[1] - sub_y) < 6}
    if len(head) < 5: continue
    cx = [head[k] for k in ('Code', 'Class', 'Sub-Class', 'Geometry', 'Symbol')]; edge = [(a + b) / 2 for a, b in zip(cx, cx[1:])]   # class | sub-class | geometry | symbol
    codes = sorted([w for w in words if CODE.match(w[4]) and abs((w[0] + w[2]) / 2 - cx[0]) < 40], key=lambda w: w[1])
    rects = []
    for dr in page.get_drawings():
        r = dr['rect']
        if 440 <= r.x0 and r.x1 <= 545 and 18 <= r.x1 - r.x0 <= 64 and 7 <= r.y1 - r.y0 <= 32: rects.append(r)
    for i, c in enumerate(codes):
        top = c[1] - 5; bottom = codes[i + 1][1] - 5 if i + 1 < len(codes) else c[1] + 40
        sub = ' '.join(w[4] for w in sorted([w for w in words if top <= w[1] < bottom and edge[1] <= (w[0] + w[2]) / 2 < edge[2]], key=lambda w: (round(w[1] / 3), w[0])))
        geom = ' '.join(w[4] for w in sorted([w for w in words if top <= w[1] < bottom and edge[2] <= (w[0] + w[2]) / 2 < edge[3]], key=lambda w: (round(w[1] / 3), w[0])))
        yc = (c[1] + c[3]) / 2; near = [r for r in rects if abs((r.y0 + r.y1) / 2 - yc) < 16]
        if not near and pn == 26 and c[4].startswith('05-'):   # the water body symbols are pictures, not drawings: cut the small solid square next to the code
            near = [pymupdf.Rect(484, yc - 5, 504, yc + 5)]
        if not near: continue
        r = min(near, key=lambda r: abs((r.y0 + r.y1) / 2 - yc) - 0.001 * (r.x1 - r.x0) * (r.y1 - r.y0))
        r = max([x for x in near if abs((x.y0 + x.y1) / 2 - (r.y0 + r.y1) / 2) < 0.6], key=lambda x: (x.x1 - x.x0) * (x.y1 - x.y0))
        crop = image.crop((int((r.x0 + 0.9) * SC), int((r.y0 + 0.9) * SC), int((r.x1 - 0.9) * SC), int((r.y1 - 0.9) * SC)))
        code = c[4]
        # some cells hold a smaller framed symbol with white around it: keep the inside of the dark frame
        g = crop.convert('L'); w, h = g.size; gp = g.load()
        dark_cols = [x for x in range(w) if sum(1 for y in range(h) if gp[x, y] < 90) > h * 0.7]
        if len(dark_cols) >= 2 and dark_cols[0] > 6 and dark_cols[-1] < w - 6 and dark_cols[-1] - dark_cols[0] > 20:
            crop = crop.crop((dark_cols[0] + 6, 6, dark_cols[-1] - 5, h - 6))
        if code in rows: continue
        crop.save(SW / f'{code}.png', optimize=True)
        rgba = crop.crop((2, 2, crop.width - 2, crop.height - 2)).convert('RGBA'); px = rgba.load()   # 2 px off every edge: no white seam where the tile repeats
        for x in range(rgba.width):
            for y in range(rgba.height):
                if min(px[x, y][:3]) > 235: px[x, y] = (255, 255, 255, 0)
        rgba.save(TL / f'{code}.png', optimize=True)
        main, second = colours(crop)
        rows[code] = dict(code=code, classNo=int(code[:2]) - 5 if code[:2] != '05' else 0, cls=CLASSES.get(code[:2], '?'), sub=re.sub(r'\s+', ' ', sub).strip(),
                          geom=geom.strip() or 'Polygon', color=main, color2=second, swatch=f'swatches/{code}.png', page=pn)
# rows the PDF prints WITHOUT a code: Green belt (Table 10, class 22 Green Areas, between 27-03 and 27-04). We give them <code of the row above>b.
for pn, first, second, above, cls_name, sub_name in ((32, 'Green', 'belt', '27-03', 'Green Areas', 'Green belt'),):
    page = doc[pn - 1]; image = Image.open(io.BytesIO(page.get_pixmap(dpi=DPI).tobytes('png'))).convert('RGB'); words = page.get_text('words')
    hit = next((w for i, w in enumerate(words[:-1]) if w[4] == first and words[i + 1][4] == second and 240 < w[0] < 400), None)
    if hit and above + 'b' not in rows:
        yc = (hit[1] + hit[3]) / 2
        near = [dr['rect'] for dr in page.get_drawings() if 440 <= dr['rect'].x0 and dr['rect'].x1 <= 545 and 18 <= dr['rect'].x1 - dr['rect'].x0 <= 64 and 7 <= dr['rect'].y1 - dr['rect'].y0 <= 32 and abs((dr['rect'].y0 + dr['rect'].y1) / 2 - yc) < 8]
        if near:
            r = max(near, key=lambda x: (x.x1 - x.x0) * (x.y1 - x.y0)); code = above + 'b'
            crop = image.crop((int((r.x0 + 0.9) * SC), int((r.y0 + 0.9) * SC), int((r.x1 - 0.9) * SC), int((r.y1 - 0.9) * SC))); crop.save(SW / f'{code}.png', optimize=True)
            rgba = crop.crop((2, 2, crop.width - 2, crop.height - 2)).convert('RGBA'); px = rgba.load()
            for x in range(rgba.width):
                for y in range(rgba.height):
                    if min(px[x, y][:3]) > 235: px[x, y] = (255, 255, 255, 0)
            rgba.save(TL / f'{code}.png', optimize=True); main, second_c = colours(crop)
            rows[code] = dict(code=code, classNo=int(above[:2]) - 5, cls=cls_name, sub=sub_name + ' (no code printed in the PDF)', geom='Polygon', color=main, color2=second_c, swatch=f'swatches/{code}.png', page=pn)
if '27-03b' in rows and rows.get('27-03', {}).get('sub', '').startswith('Social'): rows['27-03']['sub'] = 'Social (forest)'   # the printed cell is two lines: Social / Green belt, each with its own symbol
json.dump(sorted(rows.values(), key=lambda o: o['code']), open(OUT / 'amrut-codes.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(len(rows), 'sub-classes;', sum(1 for r in rows.values() if r['sub']), 'with a name')
