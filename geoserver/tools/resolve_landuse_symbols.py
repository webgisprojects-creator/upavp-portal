"""Decide, for every kind of polygon in the sector land use layer (Planning:vrindavan_landuse), which AMRUT symbol it gets.

    python -I geoserver/tools/resolve_landuse_symbols.py        (reads geoserver/amrut/landuse-combos.json, writes landuse-resolution.json)

The layer has the columns landuse, class, subclass, code (the AMRUT code of the standard). landuse-combos.json is the list of the
different (landuse, class, subclass, code) found in the table, with the number of polygons and the area (taken from the database, read-only).
Rules, in this order, strictly by the standard (docs/amrut-symbology.md):
  1. the code is used when it is a code of the standard AND the standard puts that code in the same class as the class column
     (typos 06/01 and 06-01l are read as 06-01);
  2. a code that belongs to another class (e.g. Green belt with 10-01, which is School) is ignored: the class and sub-class say the same thing together;
  3. no usable code: the code most rows with the same class and sub-class carry (Park -> 17-02), and "Green belt" is the Green belt row of the standard (27-03b);
  4. still nothing: the symbol of the class (its flat colour);
  5. no class at all (or Encroachment, Existing Structure): no AMRUT symbol, the old "not recorded" look stays.
"""
import json, re, pathlib, collections
A = pathlib.Path(__file__).resolve().parents[2] / 'geoserver/amrut'
codes = {o['code']: o for o in json.load(open(A / 'amrut-codes.json', encoding='utf-8'))}
classcol = json.load(open(A / 'amrut-symbols.json', encoding='utf-8'))['classColors']
norm = lambda s: re.sub(r'[^a-z]', '', (s or '').lower().replace('and', '').replace('&', ''))
CLASS_BY_NORM = {norm(k): k for k in classcol}
ALIAS = {'government': 'Central Govt. Property', 'institutional': 'Educational'}   # the layer's own names for these
NONE_LANDUSE = {'encroachment', 'existingstructure'}
def canon(c):
    n = norm(c)
    return None if not n else CLASS_BY_NORM.get(n) or ALIAS.get(n)
def clean(code):
    c = (code or '').strip().replace('/', '-'); c = re.sub(r'[a-z]$', '', c)
    return c if c in codes else None
rows = json.load(open(A / 'landuse-combos.json'))
merged = collections.OrderedDict()
for r in rows:
    k = (r['landuse'], r['class'], r['subclass'], r['code'])
    m = merged.setdefault(k, dict(landuse=r['landuse'], cls_col=r['class'], subclass=r['subclass'], code_col=r['code'], n=0, ha=0.0)); m['n'] += r['n']; m['ha'] += float(r['ha'] or 0)
majority = collections.defaultdict(collections.Counter)
for m in merged.values():
    c, cls = clean(m['code_col']), canon(m['cls_col'] or m['landuse'])
    if c and cls and canon(codes[c]['cls']) == cls: majority[(cls, norm(m['subclass']))][c] += m['n']
out = []
for m in merged.values():
    cls, code = canon(m['cls_col'] or m['landuse']), clean(m['code_col']); sym = None; why = ''
    if norm(m['landuse']) in NONE_LANDUSE or cls is None: why = 'no class (or Encroachment / Existing Structure): no AMRUT symbol'
    else:
        if code and canon(codes[code]['cls']) == cls: sym, why = code, 'code'
        elif code: why = 'code of another class ignored; '
        if sym is None and norm(m['subclass']) == 'greenbelt' and cls == 'Green Areas': sym, why = '27-03b', why + 'Green belt row of the standard'
        if sym is None and majority.get((cls, norm(m['subclass']))): sym, why = majority[(cls, norm(m['subclass']))].most_common(1)[0][0], why + 'same class and sub-class as coded rows'
        if sym is None: sym, why = 'class:' + cls, why + 'class only'
    label = (codes[sym]['sub'] if sym and not sym.startswith('class:') else cls) if sym else None
    out.append(dict(landuse=m['landuse'], cls_col=m['cls_col'], subclass=m['subclass'], code_col=m['code_col'], n=m['n'], ha=round(m['ha'], 1), symbol=sym, cls=cls, label=label, why=why.strip('; ')))
json.dump(out, open(A / 'landuse-resolution.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
by = collections.defaultdict(lambda: [0, 0.0])
for o in out:
    k = 'none' if not o['symbol'] else 'class only' if o['symbol'].startswith('class:') else o['why'].split(';')[-1].strip()
    by[k][0] += o['n']; by[k][1] += o['ha']
print(len(out), 'kinds;', {k: (v[0], round(v[1], 1)) for k, v in by.items()}, '| distinct symbols', len({o['symbol'] for o in out if o['symbol']}))
