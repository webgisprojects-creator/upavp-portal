"""Prepare an official Section 28 or Section 32 boundary file for loading: village polygons, WGS 84, one CSV (geometry as EWKT).

    python -I geoserver/tools/prepare_dhara.py "<folder with the .shp>" dhara28_sec.csv

Then load it with db/dhara-official.sql (it makes the single outline the map shows). The land figures (total, proposed, acquired)
are kept exactly as written in the file, in the notification's own units (e.g. 2-12-0-0).
"""
import glob, sys
import geopandas as gpd
from shapely.geometry import MultiPolygon

src, out_path = sys.argv[1], sys.argv[2]
g = gpd.read_file(glob.glob(src + '/**/*.shp', recursive=True)[0]).to_crs(4326)
NAMES = {'BARAULIKHALILABAD': 'Barauli Khalilabad', 'BIRURA': 'Birura', 'HAWAITMAU MAWAIYA': 'Haiwatmau Mawaiya',
         'UTHRETHIYA': 'Uthrethiya', 'KHARIKA': 'Kharika'}
g['village'] = g['VILLAGE'].str.strip().str.upper().map(NAMES)
assert g.village.notna().all(), g[['VILLAGE', 'village']]
g['geometry'] = g.geometry.make_valid().map(lambda geom: MultiPolygon([p for p in (geom.geoms if hasattr(geom, 'geoms') else [geom]) if p.geom_type == 'Polygon']))
g['area_ha'] = (g.to_crs(32644).area / 1e4).round(2)
out = g[['village', 'Total_Land', 'Praposed_L', 'Acquired_L', 'Total_La_1', 'Praposed_1', 'Acquired_1', 'area_ha']].copy()
out.columns = ['village', 'total_land', 'proposed_land', 'acquired_land', 'total_land_32', 'proposed_land_32', 'acquired_land_32', 'area_ha']
out['wkt'] = ['SRID=4326;' + geom.wkt for geom in g.geometry]
out.to_csv(out_path, index=False)
print(out.drop(columns='wkt').to_string())
