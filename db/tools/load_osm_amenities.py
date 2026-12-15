"""Add the OpenStreetMap amenities of the Vrindavan Yojana to lucknow.vrindavan_amenities (db/amenities.sql), the database first.

    python -I db/tools/load_osm_amenities.py > osm-load.sql
    psql -d upavp_geo -v ON_ERROR_STOP=1 -f osm-load.sql        (as the database owner; the rows are added, nothing is changed)

Reads the OSM main API for the box of the Yojana (one small call, about 3 MB: well inside the API's limit of 0.25 square degrees; Overpass is not needed).
Keeps what an amenity is (schools, health, banks, petrol, worship, bus, post office, hotels, police / fire, stadium, community centre).
An OSM point within 30 m of a database point of the same kind is dropped (the database wins). Data (c) OpenStreetMap contributors, ODbL: the popup says so.
"""
import json, sys, urllib.request, xml.etree.ElementTree as ET
BBOX = '80.9395,26.733,80.9785,26.7885'
KINDS = {('amenity', 'hospital'): 'Hospital / health', ('amenity', 'clinic'): 'Hospital / health', ('amenity', 'doctors'): 'Hospital / health', ('amenity', 'blood_bank'): 'Hospital / health',
         ('amenity', 'pharmacy'): 'Hospital / health', ('amenity', 'school'): 'Education', ('amenity', 'college'): 'Education', ('amenity', 'university'): 'Education',
         ('amenity', 'kindergarten'): 'Education', ('amenity', 'bank'): 'ATM / Bank', ('amenity', 'atm'): 'ATM / Bank', ('amenity', 'fuel'): 'Petrol pump',
         ('amenity', 'place_of_worship'): 'Religious place', ('amenity', 'bus_station'): 'Bus stop', ('highway', 'bus_stop'): 'Bus stop', ('amenity', 'post_office'): 'Post office',
         ('tourism', 'hotel'): 'Hotel', ('tourism', 'guest_house'): 'Hotel', ('tourism', 'motel'): 'Hotel', ('tourism', 'hostel'): 'Hotel', ('amenity', 'police'): 'Police / fire',
         ('amenity', 'fire_station'): 'Police / fire', ('leisure', 'stadium'): 'Stadium', ('leisure', 'sports_centre'): 'Stadium', ('amenity', 'community_centre'): 'Community centre',
         ('amenity', 'townhall'): 'Government office', ('amenity', 'courthouse'): 'Government office'}
request = urllib.request.Request(f'https://api.openstreetmap.org/api/0.6/map?bbox={BBOX}', headers={'User-Agent': 'upavp-portal-amenities/1.0 (one small bbox read)'})
root = ET.fromstring(urllib.request.urlopen(request, timeout=180).read())
nodes = {n.get('id'): (float(n.get('lon')), float(n.get('lat'))) for n in root.findall('node')}
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
objects = [('node', n.get('id'), tags(n), nodes[n.get('id')]) for n in root.findall('node')]
for w in root.findall('way'):
    pts = [nodes[nd.get('ref')] for nd in w.findall('nd') if nd.get('ref') in nodes]
    if pts: objects.append(('way', w.get('id'), tags(w), (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))))
q = lambda v: 'NULL' if v in (None, '') else "'" + str(v).replace("'", "''") + "'"
rows = []
for kind, oid, t, (lon, lat) in objects:
    category = next((KINDS[(k, v)] for k, v in t.items() if (k, v) in KINDS), None)
    if category:
        address = t.get('addr:full') or ' '.join(x for x in (t.get('addr:housenumber'), t.get('addr:street')) if x) or None
        rows.append(f"({q(category)},{q(t.get('name'))},{q(address)},{q(t.get('phone') or t.get('contact:phone'))},NULL,'OSM','osm',{q(kind + '/' + oid)},ST_SetSRID(ST_MakePoint({lon},{lat}),4326))")
print(f"""\\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE upavp_geo_owner;
CREATE TEMP TABLE osm_stage (category text, name text, address text, phone text, ward_no text, source text, source_table text, source_id text, geom geometry(Point,4326)) ON COMMIT DROP;
INSERT INTO osm_stage VALUES
{(',' + chr(10)).join(rows)};
INSERT INTO lucknow.vrindavan_amenities (category, name, address, phone, ward_no, source, source_table, source_id, geom)
SELECT DISTINCT ON (s.category, coalesce(s.name, s.source_id), round(ST_X(s.geom)::numeric, 4)) s.*
FROM osm_stage s
WHERE EXISTS (SELECT 1 FROM lucknow.vrindavan_scheme_boundary b WHERE ST_DWithin(b.geom::geography, s.geom::geography, 100))
  AND NOT EXISTS (SELECT 1 FROM lucknow.vrindavan_amenities a WHERE a.source = 'DB' AND a.category = s.category AND ST_DWithin(a.geom::geography, s.geom::geography, 30))
ON CONFLICT (source, source_table, source_id) DO NOTHING;
COMMIT;""", file=sys.stdout)
