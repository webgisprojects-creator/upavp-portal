\set ON_ERROR_STOP 1
-- Drawing aids for lucknow.vrindavan_roads, in NEW columns only (shapes and original text are unchanged). Run again after
-- reloading the road data, then reload the map server's catalogue.
--   row_label   tidy width text, e.g. "9M Wide Road"        row_width   width in metres
--   center_line the middle of the road, following its bends   label_line  the longest piece of it (carries the name)
--   dim_line    edge-to-edge line across the road, for the width arrows
BEGIN;
ALTER TABLE lucknow.vrindavan_roads
  ADD COLUMN IF NOT EXISTS row_label text, ADD COLUMN IF NOT EXISTS row_width numeric,
  ADD COLUMN IF NOT EXISTS label_line geometry(LineString, 4326), ADD COLUMN IF NOT EXISTS center_line geometry(MultiLineString, 4326),
  ADD COLUMN IF NOT EXISTS dim_line geometry(LineString, 4326);

UPDATE lucknow.vrindavan_roads SET row_label =
  trim_scale((substring("row" FROM '^\s*([0-9]+(?:\.[0-9]+)?)'))::numeric)::text || 'M ' ||
  CASE WHEN "row" ~* 'service' THEN 'Service Road' WHEN "row" ~* 'paint' THEN 'Painted Road' WHEN "row" ~* 'drive' THEN 'Drive Way' ELSE 'Wide Road' END
WHERE "row" ~ '^\s*[0-9]';
UPDATE lucknow.vrindavan_roads SET row_width = substring(row_label FROM '^[0-9.]+')::numeric, center_line = NULL, label_line = NULL, dim_line = NULL;

-- 1. middle line: edges of the Voronoi cells of points along the road edge that lie well inside the road
CREATE TEMP TABLE r ON COMMIT DROP AS
  SELECT gid, coalesce(row_width, 6)::float8 AS w, ST_MakeValid(ST_Transform(geom, 32644)) AS g FROM lucknow.vrindavan_roads;
CREATE TEMP TABLE mid ON COMMIT DROP AS
  SELECT gid, ST_LineMerge(ST_Collect(e.geom)) AS line
  FROM (SELECT gid, w, ST_Buffer(g, -least(w, ST_Area(g) / nullif(ST_Perimeter(g), 0) * 2) * 0.3) AS core,
               ST_VoronoiLines(ST_Segmentize(ST_Boundary(g), greatest(w / 4, 1.0))) AS cells FROM r) s,
       LATERAL ST_Dump(s.cells) e
  WHERE ST_CoveredBy(e.geom, s.core)
  GROUP BY gid;
-- drop the short stubs; fall back to the long axis of the enclosing box where nothing is left
CREATE TEMP TABLE parts ON COMMIT DROP AS
  SELECT m.gid, d.geom AS part, ST_Length(d.geom) AS len FROM mid m JOIN r USING (gid), LATERAL ST_Dump(m.line) d WHERE ST_Length(d.geom) > r.w * 1.6;  -- shorter pieces are stubs at corners and turning circles
INSERT INTO parts
  SELECT b.gid, d.geom, ST_Length(d.geom)
  FROM (SELECT gid, g, ST_ExteriorRing(ST_OrientedEnvelope(g)) AS o FROM r WHERE gid NOT IN (SELECT gid FROM parts)) b,
  LATERAL ST_Dump(ST_CollectionExtract(ST_Intersection(g,
    CASE WHEN ST_Distance(ST_PointN(o,1), ST_PointN(o,2)) < ST_Distance(ST_PointN(o,2), ST_PointN(o,3))
      THEN ST_MakeLine(ST_LineInterpolatePoint(ST_MakeLine(ST_PointN(o,1), ST_PointN(o,2)), 0.5), ST_LineInterpolatePoint(ST_MakeLine(ST_PointN(o,3), ST_PointN(o,4)), 0.5))
      ELSE ST_MakeLine(ST_LineInterpolatePoint(ST_MakeLine(ST_PointN(o,2), ST_PointN(o,3)), 0.5), ST_LineInterpolatePoint(ST_MakeLine(ST_PointN(o,4), ST_PointN(o,1)), 0.5))
    END), 2)) d;
UPDATE lucknow.vrindavan_roads t SET center_line = ST_Transform(ST_Multi(ST_SimplifyPreserveTopology(p.all_parts, 0.6)), 4326)
FROM (SELECT gid, ST_Collect(part) AS all_parts FROM parts GROUP BY gid) p WHERE t.gid = p.gid;

-- 2. name line (longest piece, read left to right) and 3. a width line across the road at a third of its length
CREATE TEMP TABLE longest ON COMMIT DROP AS
  SELECT DISTINCT ON (gid) gid, ST_SimplifyPreserveTopology(part, 1.0) AS part FROM parts ORDER BY gid, len DESC;
-- two separate statements: one statement cannot update the same row twice
UPDATE lucknow.vrindavan_roads t SET label_line = ST_Transform(
    CASE WHEN ST_X(ST_StartPoint(l.part)) <= ST_X(ST_EndPoint(l.part)) THEN l.part ELSE ST_Reverse(l.part) END, 4326)
  FROM longest l WHERE t.gid = l.gid;
WITH at AS (
  SELECT l.gid, r.g, r.w, ST_LineInterpolatePoint(l.part, 0.3) AS p,
         ST_Azimuth(ST_LineInterpolatePoint(l.part, 0.28), ST_LineInterpolatePoint(l.part, 0.32)) + pi() / 2 AS across
  FROM longest l JOIN r USING (gid)
), cut AS (
  SELECT DISTINCT ON (a.gid) a.gid, d.geom AS line, a.w
  FROM at a, LATERAL ST_Dump(ST_CollectionExtract(ST_Intersection(a.g, ST_MakeLine(
    ST_Translate(a.p, sin(a.across) * a.w * 1.5, cos(a.across) * a.w * 1.5), ST_Translate(a.p, -sin(a.across) * a.w * 1.5, -cos(a.across) * a.w * 1.5))), 2)) d
  WHERE a.across IS NOT NULL
  ORDER BY a.gid, ST_Distance(d.geom, a.p)
)
-- only where the cut really measures the width (not along a junction)
UPDATE lucknow.vrindavan_roads t SET dim_line = ST_Transform(c.line, 4326) FROM cut c
WHERE t.gid = c.gid AND ST_Length(c.line) BETWEEN c.w * 0.7 AND c.w * 1.35;
CREATE INDEX IF NOT EXISTS vrindavan_roads_label_line_idx ON lucknow.vrindavan_roads USING gist (label_line);
CREATE INDEX IF NOT EXISTS vrindavan_roads_center_line_idx ON lucknow.vrindavan_roads USING gist (center_line);
CREATE INDEX IF NOT EXISTS vrindavan_roads_dim_line_idx ON lucknow.vrindavan_roads USING gist (dim_line);
COMMIT;
SELECT count(*) AS roads, count(center_line) AS with_center_line, count(label_line) AS with_name_line, count(dim_line) AS with_width_arrows,
  round(sum(ST_Length(center_line::geography))::numeric / 1000, 1) AS center_line_km FROM lucknow.vrindavan_roads;
