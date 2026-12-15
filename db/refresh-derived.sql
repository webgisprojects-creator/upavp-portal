-- ONE function that works out every value the dashboard derives from the layout, roads, cadastral and Dhara tables, so that new or
-- corrected data is picked up without anyone editing code. It only writes rows whose value actually changes (safe to run often) and
-- returns how many it changed. It adds its columns if a freshly loaded table does not have them yet.
--   SELECT * FROM lucknow.refresh_derived();
-- Run it after every data load; a scheduled job on the database server can run it as well.
-- Distances and buffers are made in UTM 44N (metres); areas on the spheroid (geography). Shapes are stored in 4326.
CREATE OR REPLACE FUNCTION lucknow.refresh_derived() RETURNS TABLE (what text, rows_changed bigint) LANGUAGE plpgsql AS $function$
DECLARE n bigint;
BEGIN
  ALTER TABLE lucknow.vrindavan_layout
    ADD COLUMN IF NOT EXISTS nature text, ADD COLUMN IF NOT EXISTS counts_as_property boolean DEFAULT true,
    ADD COLUMN IF NOT EXISTS property_type_inferred text, ADD COLUMN IF NOT EXISTS housing_segment text,
    ADD COLUMN IF NOT EXISTS plot_area_m2 numeric, ADD COLUMN IF NOT EXISTS main_road_width_m numeric;

  -- 1. public land or property (rules: lucknow.category_nature, plot-number codes, unnumbered shapes)
  CREATE TEMP TABLE d_nature ON COMMIT DROP AS
  SELECT t.gid, r.nature, COALESCE(r.counts_as_property, true) AS counts
  FROM lucknow.vrindavan_layout t
  LEFT JOIN LATERAL (
    SELECT x.nature, x.counts_as_property FROM (
      SELECT 'park'::text AS nature, false AS counts_as_property, 0 AS priority WHERE lower(trim(COALESCE(t.property_t, ''))) = 'park'
      UNION ALL
      SELECT CASE upper(substring(t.plot_no_ from '/\s*([A-Za-z]+)')) WHEN 'P' THEN 'park' WHEN 'GB' THEN 'green-belt' ELSE 'utility' END, false, 4
       WHERE COALESCE(trim(t.property_t), '') IN ('', 'null') AND upper(substring(t.plot_no_ from '/\s*([A-Za-z]+)')) IN ('P', 'GB', 'UT', 'OHT')
      UNION ALL
      SELECT CASE WHEN ST_Area(t.geom::geography) < 5000 THEN 'road' ELSE 'reserved' END, false, 5
       WHERE COALESCE(trim(t.plot_no_), '') = '' AND COALESCE(trim(t.property_t), '') IN ('', 'null')
         AND COALESCE(trim(t.category), '') = '' AND COALESCE(trim(t.status), '') = ''
      UNION ALL
      SELECT c.nature, c.counts_as_property, c.priority FROM lucknow.category_nature c
       WHERE COALESCE(trim(t.property_t), '') IN ('', 'null') AND t.category ~* c.pattern
    ) x ORDER BY x.priority LIMIT 1
  ) r ON true;
  UPDATE lucknow.vrindavan_layout l SET nature = d.nature, counts_as_property = d.counts FROM d_nature d
   WHERE l.gid = d.gid AND (l.nature IS DISTINCT FROM d.nature OR l.counts_as_property IS DISTINCT FROM d.counts);
  GET DIAGNOSTICS n = ROW_COUNT; what := 'public land / property'; rows_changed := n; RETURN NEXT;

  -- 2. type read from category or plot-number code where PEMS has none (never overwrites property_t); group housing is residential
  CREATE TEMP TABLE d_type ON COMMIT DROP AS
  SELECT gid, CASE
    WHEN NOT counts_as_property OR NOT (COALESCE(trim(property_t), '') = '' OR lower(trim(property_t)) = 'null') THEN NULL
    WHEN code IN ('PH', 'PR') THEN NULL -- premium housing: PEMS records these Non Residential; left open until the Parishad decides
    WHEN category ~* 'group housing' OR code = 'GH' THEN 'Residential'
    WHEN category ~* 'commercial|shop|l\.s\.c|csc|kiosk|mall|hotel|\mit plots?\M|vegetable|multiplex' THEN 'Non Residential'
    WHEN category ~* 'plot|house|ews|e\.w\.s|\mlig\M|\mmig\M|\mhig\M|residential|\d/\d+ type|bhk|sq' THEN 'Residential'
    WHEN code IN ('K', 'D', 'B', 'C', 'A', 'E') THEN 'Residential'
    WHEN code IN ('COM', 'COMM', 'CP', 'INS', 'INST', 'LSC', 'L', 'CSC', 'NH', 'PS', 'NS', 'SCH', 'HS', 'HC', 'ITP', 'HT', 'VP', 'ML') THEN 'Non Residential'
    WHEN upper(trim(plot_no_)) IN ('COMMERCIAL', 'MULTIPLEX') THEN 'Non Residential'
    WHEN upper(trim(plot_no_)) = 'RESIDENTIAL' THEN 'Residential' END AS inferred
  FROM (SELECT *, upper(substring(plot_no_ from '/\s*([A-Za-z]+)')) AS code FROM lucknow.vrindavan_layout) s;
  UPDATE lucknow.vrindavan_layout l SET property_type_inferred = d.inferred FROM d_type d
   WHERE l.gid = d.gid AND l.property_type_inferred IS DISTINCT FROM d.inferred;
  GET DIAGNOSTICS n = ROW_COUNT; what := 'inferred property type'; rows_changed := n; RETURN NEXT;

  -- 3. housing group
  CREATE TEMP TABLE d_segment ON COMMIT DROP AS
  SELECT gid, CASE WHEN NOT counts_as_property THEN NULL
    WHEN category ~* '\mews\M|e\.w\.s' THEN 'EWS' WHEN category ~* '\mlig\M|l\.i\.g' THEN 'LIG'
    WHEN category ~* '\mmig\M|m\.i\.g' THEN 'MIG' WHEN category ~* '\mhig\M|h\.i\.g' THEN 'HIG' END AS segment
  FROM lucknow.vrindavan_layout;
  UPDATE lucknow.vrindavan_layout l SET housing_segment = d.segment FROM d_segment d
   WHERE l.gid = d.gid AND l.housing_segment IS DISTINCT FROM d.segment;
  GET DIAGNOSTICS n = ROW_COUNT; what := 'housing group'; rows_changed := n; RETURN NEXT;

  -- 4. plot area
  UPDATE lucknow.vrindavan_layout SET plot_area_m2 = round(ST_Area(geom::geography)::numeric, 1)
   WHERE plot_area_m2 IS DISTINCT FROM round(ST_Area(geom::geography)::numeric, 1);
  GET DIAGNOSTICS n = ROW_COUNT; what := 'plot area'; rows_changed := n; RETURN NEXT;

  -- 5. width of the widest road within 6 m of the plot
  CREATE TEMP TABLE d_plot ON COMMIT DROP AS SELECT gid, ST_Transform(geom, 32644) g FROM lucknow.vrindavan_layout; -- every plot: public land on a road has a road width too
  CREATE INDEX ON d_plot USING gist (g);
  CREATE TEMP TABLE d_road ON COMMIT DROP AS
    SELECT (regexp_match(row_label, '^\s*([0-9.]+)\s*M', 'i'))[1]::numeric w, ST_Transform(geom, 32644) g
    FROM lucknow.vrindavan_roads WHERE row_label ~* '^\s*[0-9.]+\s*M';
  CREATE INDEX ON d_road USING gist (g);
  ANALYZE d_plot; ANALYZE d_road;
  CREATE TEMP TABLE d_width ON COMMIT DROP AS
    SELECT l.gid, x.w FROM lucknow.vrindavan_layout l
    LEFT JOIN (SELECT p.gid, max(r.w) w FROM d_plot p JOIN d_road r ON ST_DWithin(p.g, r.g, 6) GROUP BY 1) x USING (gid);
  UPDATE lucknow.vrindavan_layout l SET main_road_width_m = d.w FROM d_width d
   WHERE l.gid = d.gid AND l.main_road_width_m IS DISTINCT FROM d.w;
  GET DIAGNOSTICS n = ROW_COUNT; what := 'road width'; rows_changed := n; RETURN NEXT;

  -- 6. village parcels against the Dhara 28 / 32 outlines (Kalli Paschim has no notification data)
  CREATE TEMP TABLE d_dhara ON COMMIT DROP AS
  SELECT gid,
    ST_Intersects((SELECT ST_Union(geom) FROM lucknow.dhara28), ST_PointOnSurface(geom)) AS in28,
    ST_Intersects((SELECT ST_Union(geom) FROM lucknow.dhara32), ST_PointOnSurface(geom)) AS in32
  FROM lucknow.vrindavan_cadastral WHERE village <> 'Kalli Paschim';
  UPDATE lucknow.vrindavan_cadastral c SET in_dhara28 = d.in28, in_dhara32 = d.in32,
         notification = CASE WHEN d.in32 THEN 'Dhara 32' WHEN d.in28 THEN 'Dhara 28 only' ELSE 'Not notified' END
    FROM d_dhara d WHERE c.gid = d.gid AND (c.in_dhara28 IS DISTINCT FROM d.in28 OR c.in_dhara32 IS DISTINCT FROM d.in32
      OR c.notification IS DISTINCT FROM CASE WHEN d.in32 THEN 'Dhara 32' WHEN d.in28 THEN 'Dhara 28 only' ELSE 'Not notified' END);
  GET DIAGNOSTICS n = ROW_COUNT; what := 'Dhara flags'; rows_changed := n; RETURN NEXT;
END $function$;
