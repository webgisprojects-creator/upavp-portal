# Prepare the five village cadastral files (Villages_01.12.26) for loading:
#   - one cadastral table: every parcel, one column set, reprojected from UTM 44N to 4326, shapes repaired
#   - Dhara 28 and Dhara 32: the parcels flagged 28 / 32 dissolved into one boundary each (closing gaps up to 2 m between
#     neighbouring parcels, dropping holes under 500 m2), plus a per-village summary
#   python -I villages_prep.py <Villages folder> <out folder>
import os, re, sys
import geopandas as gpd
import pandas as pd
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import unary_union

src, out = sys.argv[1], sys.argv[2]
FILES = {  # file: (path, canonical village name (as in the village boundary layer), gata column, 28 column, 32 column)
    'Baraulikhalilabad': ('Baraulikhalilabad/Baraulikhalilabad.shp', 'Barauli Khalilabad', 'KHASRA', 'Section_28', 'Section_32'),
    'Birura': ('Birura/Birura.shp', 'Birura', 'Gaata_No', 'Sec_28', 'Sec_32'),
    'Haiwatamau_Mawaiya': ('Haiwatamau_Mawaiya/Haiwatamau_Mawaiya.shp', 'Haiwatmau Mawaiya', 'Gaata_No', 'Sec_28', 'Sec_32'),
    'Kharika': ('Kharika/Kharika.shp', 'Kharika', 'Gaata_No', 'Sec_28', 'Sec_32'),
    'Uttarhathiya': ('Uttarhathiya.shp', 'Uthrethiya', 'Gaata_No', 'Section_28', 'Sec_32'),
}
LAND28 = ['Total_Land', 'Praposed_L', 'Proposed_L', 'Acquired_L']
LAND32 = ['Total_La_1', 'Praposed_1', 'Proposed_1', 'Acquired_1']

def pick(row, names):
    for n in names:
        if n in row and pd.notna(row[n]) and str(row[n]).strip() not in ('', 'nan'):
            return str(row[n]).strip()
    return None

frames = []
for key, (path, village, gata, c28, c32) in FILES.items():
    g = gpd.read_file(os.path.join(src, path))
    g['geometry'] = g.geometry.make_valid()
    g = g.explode(index_parts=False)
    g = g[g.geometry.geom_type == 'Polygon'].reset_index(drop=True)
    rows = pd.DataFrame({
        'village': village,
        'village_source': key,
        'gata_no': g[gata].map(lambda v: None if pd.isna(v) else re.sub(r'\.0$', '', str(v).strip())),
        'gata_no_as': g['Gata_No_as'] if 'Gata_No_as' in g else None,
        'category': g['Category'] if 'Category' in g else None,
        'khata_khau': g['Khata__Kha'] if 'Khata__Kha' in g else (g['Khata_Khau'] if 'Khata_Khau' in g else None),
        'area__hec_': g['Area__Hec_'] if 'Area__Hec_' in g else None,
        'in_dhara28': g[c28].notna(),
        'in_dhara32': g[c32].notna(),
        'dhara28_total_land': g.apply(lambda r: pick(r, [LAND28[0]]), axis=1),
        'dhara28_proposed': g.apply(lambda r: pick(r, ['Praposed_L', 'Proposed_L']), axis=1),
        'dhara28_acquired': g.apply(lambda r: pick(r, ['Acquired_L']), axis=1),
        'dhara32_total_land': g.apply(lambda r: pick(r, [LAND32[0]]), axis=1),
        'dhara32_proposed': g.apply(lambda r: pick(r, ['Praposed_1', 'Proposed_1']), axis=1),
        'dhara32_acquired': g.apply(lambda r: pick(r, ['Acquired_1']), axis=1),
    })
    rows['geometry'] = g.geometry.values
    frames.append(gpd.GeoDataFrame(rows, geometry='geometry', crs=g.crs))
cad = pd.concat(frames, ignore_index=True)
cad = gpd.GeoDataFrame(cad, geometry='geometry', crs=frames[0].crs)
cad['area_ha'] = (cad.area / 1e4).round(4)               # from the shapes (UTM metres)

CLOSE_M = 5.0        # gaps up to 10 m between notified parcels (field paths, drawing slivers) are closed
MIN_HOLE_M2 = float('inf')  # the Dhara line is the OUTER limit of the notified land: unnotified enclaves (railway land, roads, nala) are not
                            # cut out of it; they show on the cadastral, where only the notified parcels carry the tint
MIN_BLOCK_M2 = 10000        # a notified block under 1 ha, far from the rest, is not drawn as a boundary (it still shows tinted on the cadastral)
def dissolve(df, label):
    merged = unary_union(df.geometry.values)
    closed = merged.buffer(CLOSE_M, resolution=8).buffer(-CLOSE_M, resolution=8)    # morphological closing: corners of the real outline stay sharp
    parts = [closed] if closed.geom_type == 'Polygon' else list(closed.geoms)
    cleaned = []
    for p in parts:
        holes = [r for r in p.interiors if Polygon(r).area >= MIN_HOLE_M2]
        cleaned.append(Polygon(p.exterior, holes).simplify(0.4, preserve_topology=True))   # 40 cm: removes digitising jitter, invisible on the map
    dropped = [c for c in cleaned if c.area < MIN_BLOCK_M2]
    cleaned = [c for c in cleaned if c.area >= MIN_BLOCK_M2]
    for c in dropped:
        inside = df[df.geometry.representative_point().within(c.buffer(1))]
        print(f'    not drawn as boundary ({label}): {c.area/1e4:.2f} ha block, parcels', [(r.village, r.gata_no) for r in inside.itertuples()][:4])
    return MultiPolygon(cleaned)

def table(flag, name):
    sel = cad[cad[flag]]
    geom = dissolve(sel, name)
    per_village = '; '.join(f"{v}: {len(d)} parcels, {d.area.sum() / 1e4:.1f} ha" for v, d in sel.groupby('village'))
    return gpd.GeoDataFrame({'name': [name], 'parcels': [len(sel)], 'area_ha': [round(geom.area / 1e4, 2)], 'parcels_area_ha': [round(sel.area.sum() / 1e4, 2)],
                             'villages': [', '.join(sorted(sel.village.unique()))], 'village_summary': [per_village]}, geometry=[geom], crs=cad.crs)

def bycat(df, n=6):
    t = pd.DataFrame({'c': df.category.fillna('(no category)'), 'ha': df.area / 1e4}).groupby('c').ha.agg(['size', 'sum']).sort_values('sum', ascending=False).head(n)
    return {k: (int(r['size']), round(float(r['sum']), 1)) for k, r in t.iterrows()}

def verify(flag, geom, label):
    sel, rest = cad[cad[flag]], cad[~cad[flag]]
    covered = sel.geometry.map(lambda g: g.intersection(geom).area / g.area if g.area else 1)
    swallowed = rest.geometry.map(lambda g: g.intersection(geom).area / g.area if g.area else 0)
    print(f'--- check {label}: flagged parcels {len(sel)} ({sel.area.sum()/1e4:.1f} ha); boundary {geom.area/1e4:.1f} ha in {len(geom.geoms)} blocks, {sum(len(p.interiors) for p in geom.geoms)} enclaves')
    print(f'    flagged parcels at least 99% inside the boundary: {(covered >= 0.99).sum()} of {len(sel)}; worst {covered.min():.2f}')
    sw, keep = rest[swallowed >= 0.5], rest[swallowed < 0.5]
    print(f'    NOT flagged but inside the boundary (filled gaps, small enclaves): {len(sw)} parcels, {sw.area.sum()/1e4:.1f} ha; by land type {bycat(sw)}')
    print(f'    NOT flagged and kept outside or as enclaves: {len(keep)} parcels, {keep.area.sum()/1e4:.1f} ha; by land type {bycat(keep)}')
    print(f'    flagged by land type {bycat(sel)}')

d28 = table('in_dhara28', 'Dhara 28 (Section 28), all villages')
d32 = table('in_dhara32', 'Dhara 32 (Section 32), all villages')
os.makedirs(out, exist_ok=True)
for name, g in (('cadastral', cad), ('dhara28', d28), ('dhara32', d32)):
    g = g.to_crs(4326)
    g['wkt'] = g.geometry.map(lambda geom: 'SRID=4326;' + geom.wkt)
    g.drop(columns='geometry').to_csv(os.path.join(out, name + '.csv'), index=False, encoding='utf-8')
    print(name, len(g))
print(d28.drop(columns='geometry').T.to_string())
print(d32.drop(columns='geometry').T.to_string())
verify('in_dhara28', d28.geometry.iloc[0], 'Dhara 28')
verify('in_dhara32', d32.geometry.iloc[0], 'Dhara 32')
print('parts in dhara28', len(d28.geometry.iloc[0].geoms), 'dhara32', len(d32.geometry.iloc[0].geoms))
