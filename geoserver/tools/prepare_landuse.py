# Prepare the "Landuse All Sectors" shapefile for loading: reproject to WGS 84 (4326), repair the 5 broken shapes, keep every
# original column (lower case) and add clean ones next to them. Writes a CSV (geometry as EWKT) for the database.
#   python -I landuse_prep.py <Landuse.shp> <out.csv>
import re, sys
import geopandas as gpd

src, out = sys.argv[1], sys.argv[2]
g = gpd.read_file(src)
g.columns = [c.lower() if c != 'geometry' else c for c in g.columns]
g = g.rename(columns={'id': 'src_id'})
g['geometry'] = g.geometry.make_valid()
g = g.explode(index_parts=False)                      # keep polygons only (make_valid can return collections)
g = g[g.geometry.geom_type == 'Polygon'].reset_index(drop=True)
g['area_ha'] = (g.to_crs(32644).area / 1e4).round(4)  # from the shapes themselves: the source Area_Sq_m is 0 almost everywhere
g = g.to_crs(4326)

CLASS = {  # one spelling per land use; the original stays in `class`
    'public & semi-public': 'Public and Semi-Public', 'public&semi public': 'Public and Semi-Public', 'public facilities': 'Public and Semi-Public',
    'health services': 'Health Services', 'village chiraiya bagh': 'Rural', 'transportation': 'Traffic Related',
    'state govt. property': 'Government', 'central govt.property': 'Government', 'csc': 'Commercial', 'communication': 'Public Utilities',
    'other house type': 'Others', 'utilityublic utilities': 'Public Utilities', 'existing structure': 'Existing Structure',
}
def clean_class(v):
    if v is None or str(v).strip() in ('', 'nan'): return None
    t = re.sub(r'\s+', ' ', str(v).strip())
    return CLASS.get(t.lower(), t)
def clean_sector(v):
    m = re.search(r'(\d+)', str(v or ''))
    return f'Sector {int(m.group(1))}' if m and 'sector' in str(v).lower() else None
def clean_code(v):
    m = re.match(r'^\d{2}(-\d{2})(-\d{2})?', str(v or '').strip())
    return m.group(0) if m else None

g['landuse'] = g['class'].map(clean_class)
g['sector_name'] = g['sector'].map(clean_sector)
g['landuse_code'] = g['code'].map(clean_code)
g['built_status'] = g['others'].map(lambda v: v if v in ('Constructed', 'Non Constructed') else None)
g['wkt'] = g.geometry.map(lambda geom: 'SRID=4326;' + geom.wkt)
cols = [c for c in g.columns if c not in ('geometry',)]
g[cols].to_csv(out, index=False, encoding='utf-8')
print(len(g), 'polygons;', 'columns:', cols)
print(g.landuse.value_counts(dropna=False).to_string())
print(g.sector_name.value_counts(dropna=False).sort_index().to_string())
