-- Loads an official Section boundary (N = 28 or 32) and makes what the map and the filters use. Run from the repo root as
--   sed 's/__N__/28/g' db/dhara-official.sql | psql -d <database>      (copy dharaN_sec.csv to /tmp on the database server first)
-- Result:
--   lucknow.dhara__N__            ONE outline: the villages merged (the official polygons overlap each other and leave slivers), holes closed
--   lucknow.dhara__N___villages   the official village polygons with their land figures, kept for reference
--   lucknow.vrindavan_cadastral   in_dhara__N__ and notification recomputed from the outline
-- The layer that was there is kept in lucknow_backup. Afterwards GeoServer needs POST /rest/reset and a PUT of the feature type.
DROP TABLE IF EXISTS lucknow.dhara__N___villages_new;
CREATE TABLE lucknow.dhara__N___villages_new (gid serial PRIMARY KEY, name text, village text, total_land text, proposed_land text, acquired_land text,
  total_land_32 text, proposed_land_32 text, acquired_land_32 text, area_ha numeric, wkt text);
\copy lucknow.dhara__N___villages_new (village,total_land,proposed_land,acquired_land,total_land_32,proposed_land_32,acquired_land_32,area_ha,wkt) from '/tmp/dhara__N___sec.csv' csv header
ALTER TABLE lucknow.dhara__N___villages_new ADD COLUMN geom geometry(MultiPolygon, 4326);
UPDATE lucknow.dhara__N___villages_new SET geom = ST_GeomFromEWKT(wkt), name = 'Dhara __N__ (Section __N__), ' || village;
ALTER TABLE lucknow.dhara__N___villages_new DROP COLUMN wkt;
CREATE INDEX ON lucknow.dhara__N___villages_new USING gist (geom);

-- the single outline: merge the villages, close the slivers between them (3 m out and back), drop holes
CREATE TABLE lucknow.dhara__N___outline_new (gid serial PRIMARY KEY, name text, villages text, area_ha numeric, geom geometry(MultiPolygon, 4326));
INSERT INTO lucknow.dhara__N___outline_new (name, villages, area_ha, geom)
SELECT 'Dhara __N__ (Section __N__)', (SELECT string_agg(village, ', ' ORDER BY village) FROM lucknow.dhara__N___villages_new),
       round((ST_Area(g::geography) / 10000)::numeric, 1), g
FROM (SELECT ST_Transform(ST_Multi(ST_Collect(ST_MakePolygon(ST_ExteriorRing(part)))), 4326) g
      FROM (SELECT (ST_Dump(ST_Buffer(ST_Buffer(ST_Union(ST_Transform(geom, 32644)), 3), -3))).geom part FROM lucknow.dhara__N___villages_new) p) x;
CREATE INDEX ON lucknow.dhara__N___outline_new USING gist (geom);

BEGIN;
CREATE TABLE IF NOT EXISTS lucknow_backup.vrindavan_cadastral_dhara__N___flags_20261202 AS SELECT gid, in_dhara28, in_dhara32, notification FROM lucknow.vrindavan_cadastral;
DO $$
DECLARE s text := to_char(now(), 'YYYYMMDDHH24MISS');
BEGIN
  IF to_regclass('lucknow.dhara__N__') IS NOT NULL THEN
    EXECUTE format('ALTER INDEX IF EXISTS lucknow.dhara__N___geom_idx RENAME TO dhara__N___geom_idx_%s', s);
    EXECUTE format('ALTER INDEX IF EXISTS lucknow.dhara__N___pkey RENAME TO dhara__N___pkey_%s', s);
    EXECUTE format('ALTER SEQUENCE IF EXISTS lucknow.dhara__N___gid_seq RENAME TO dhara__N___gid_seq_%s', s);
    EXECUTE format('ALTER TABLE lucknow.dhara__N__ RENAME TO dhara__N___%s', s);
    EXECUTE format('ALTER TABLE lucknow.dhara__N___%s SET SCHEMA lucknow_backup', s);
  END IF;
  IF to_regclass('lucknow.dhara__N___villages') IS NOT NULL THEN
    EXECUTE format('ALTER TABLE lucknow.dhara__N___villages RENAME TO dhara__N___villages_%s', s);
    EXECUTE format('ALTER TABLE lucknow.dhara__N___villages_%s SET SCHEMA lucknow_backup', s);
  END IF;
END $$;
ALTER TABLE lucknow.dhara__N___outline_new RENAME TO dhara__N__;
ALTER TABLE lucknow.dhara__N___villages_new RENAME TO dhara__N___villages;
-- a parcel is under this Dhara when a point inside it lies in the outline
UPDATE lucknow.vrindavan_cadastral c SET in_dhara__N__ = ST_Intersects((SELECT geom FROM lucknow.dhara__N__ LIMIT 1), ST_PointOnSurface(c.geom))
  WHERE c.village <> 'Kalli Paschim';
UPDATE lucknow.vrindavan_cadastral SET notification = CASE WHEN in_dhara32 THEN 'Dhara 32' WHEN in_dhara28 THEN 'Dhara 28 only' ELSE 'Not notified' END
  WHERE village <> 'Kalli Paschim';
COMMIT;
SELECT name, villages, area_ha FROM lucknow.dhara__N__;
SELECT notification, in_dhara28, in_dhara32, count(*), round(sum(area_ha)::numeric, 1) ha FROM lucknow.vrindavan_cadastral GROUP BY 1, 2, 3 ORDER BY 4 DESC;
