-- Amenities of the Vrindavan Yojana (schools, banks, hospitals, post offices, petrol pumps...): ONE new table, additive only.
-- Source order: our own database first (nv_allnndb, schema lucknow: copied here), OpenStreetMap only for what the database does not have
-- (a point of OpenStreetMap within 30 m of a database point of the same kind is dropped: one place, one point). Parks are not here: the plot layer already has them.
-- Nothing of the plot layer or any other table is changed. Undo: db/amenities-undo.sql (DROP TABLE).
BEGIN;
SET LOCAL ROLE upavp_geo_owner;
CREATE TABLE IF NOT EXISTS lucknow.vrindavan_amenities (
  gid serial PRIMARY KEY,
  category text NOT NULL,                 -- ATM / Bank, Education, Hospital / health, Post office, Petrol pump...
  name text,
  address text,
  phone text,
  ward_no text,
  source text NOT NULL CHECK (source IN ('DB', 'OSM')),   -- DB = our database, OSM = OpenStreetMap
  source_table text,                      -- DB: the table it was copied from
  source_id text,                         -- DB: its id there; OSM: the OpenStreetMap id (node/way/relation + number)
  geom geometry(Point, 4326) NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vrindavan_amenities_source_uq UNIQUE (source, source_table, source_id)
);
CREATE INDEX IF NOT EXISTS vrindavan_amenities_geom_idx ON lucknow.vrindavan_amenities USING gist (geom);
GRANT SELECT ON lucknow.vrindavan_amenities TO upavp_geo_api, upavp_geo_geoserver;
COMMIT;
