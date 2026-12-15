-- Field Remark points (the field team's inspection layer): 699 points, each with one remark. ADDITIVE ONLY: three new tables and one function in schema lucknow.
-- Nothing of lucknow.vrindavan_layout is changed. The remark is shown as an attribute of the PLOT the point lies in (popup, Analysis filters, charts, table).
--   lucknow.field_remark_map          spelling of the remark (lower case, spaces tidied) -> one of 7 meanings (code, label, flags)
--   lucknow.vrindavan_field_remarks   the points: location, the remark as typed, its code, the plot it lies in (found by location, never by number)
--   lucknow.vrindavan_field_summary   one row per plot that has a remark: how many points, the main code, the text, the two flags
--   lucknow.refresh_field_remarks()   (re)reads the codes, links the points to plots, rebuilds the summary. Run it after the plot layer is reloaded (plot gid can change).
-- Keys: every table has a primary key; remarks.spelling_key -> field_remark_map (a remark without a meaning cannot be stored);
--       summary.plot_gid -> lucknow.vrindavan_layout.gid (ON DELETE CASCADE; the summary is rebuilt by the function, so losing it costs nothing).
--       The points table has NO foreign key to the plot layer: the points are the field team's data and must survive a reload of the plot layer
--       (its plot_gid is only a link that the function works out again). If the plot layer is replaced by a rename, run refresh_field_remarks() afterwards:
--       it drops and adds the summary's foreign key again, so it points at the new table.
-- Undo: db/field-remarks-undo.sql. The points themselves are loaded once by a separate script (plot data stays out of the repository).
BEGIN;
SET LOCAL ROLE upavp_geo_owner;

CREATE TABLE IF NOT EXISTS lucknow.field_remark_map (
  spelling_key text PRIMARY KEY,          -- lower(trim(remark)) with spaces tidied
  remark_code text NOT NULL,
  remark_label text NOT NULL,
  severity integer NOT NULL,              -- 1 = most serious: the plot shows this one when it has several points
  dispute boolean NOT NULL,               -- "dispute reported"
  layout_mismatch boolean NOT NULL        -- "layout mismatch reported" (a remark can say both)
);
INSERT INTO lucknow.field_remark_map (spelling_key, remark_code, remark_label, severity, dispute, layout_mismatch) VALUES
  ('not as per layout, disputed as per superviser', 'layout_dispute', 'Layout mismatch and dispute reported', 1, true, true),
  ('disputed plots as per superviser', 'dispute', 'Dispute reported', 2, true, false),
  ('disputed as per superviser', 'dispute', 'Dispute reported', 2, true, false),
  ('not exist on ground', 'not_found', 'Plot not found on ground', 3, false, false),
  ('not as per layout', 'layout_mismatch', 'Layout mismatch reported', 4, false, true),
  ('not under avp', 'outside_avp', 'Reported outside AVP', 5, false, false),
  ('stp boundary as per superviser', 'stp_boundary', 'STP boundary', 6, false, false)
ON CONFLICT (spelling_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS lucknow.vrindavan_field_remarks (
  gid serial PRIMARY KEY,
  source_objectid integer,                -- OBJECTID in the field team's file
  batch text NOT NULL DEFAULT '2026-field-survey',
  geom geometry(Point, 4326) NOT NULL,
  remark_raw text NOT NULL,               -- exactly as typed
  remark_code text,
  remark_label text,
  severity integer,
  dispute boolean,
  layout_mismatch boolean,
  source_plot_no text,                    -- the file's own plot number: only to check the link, never used to link
  source_uniqueprop text,
  plot_gid integer,                       -- lucknow.vrindavan_layout.gid of the plot the point lies in
  match_status text NOT NULL DEFAULT 'unlinked',   -- matched | unmatched (the point is on no plot)
  imported_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE lucknow.vrindavan_field_remarks ADD COLUMN IF NOT EXISTS spelling_key text
  GENERATED ALWAYS AS (lower(regexp_replace(btrim(remark_raw), '\s+', ' ', 'g'))) STORED;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'field_remarks_spelling_fk') THEN
    ALTER TABLE lucknow.vrindavan_field_remarks ADD CONSTRAINT field_remarks_spelling_fk FOREIGN KEY (spelling_key) REFERENCES lucknow.field_remark_map (spelling_key);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'field_remarks_source_uq') THEN
    ALTER TABLE lucknow.vrindavan_field_remarks ADD CONSTRAINT field_remarks_source_uq UNIQUE (batch, source_objectid);   -- the same file cannot be loaded twice
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS vrindavan_field_remarks_geom_idx ON lucknow.vrindavan_field_remarks USING gist (geom);
CREATE INDEX IF NOT EXISTS vrindavan_field_remarks_plot_idx ON lucknow.vrindavan_field_remarks (plot_gid);

CREATE TABLE IF NOT EXISTS lucknow.vrindavan_field_summary (
  plot_gid integer PRIMARY KEY,
  point_count integer NOT NULL,
  remark_code text NOT NULL,              -- the most serious remark of the plot
  remark_label text NOT NULL,
  remark_raw text NOT NULL,               -- the remark(s) as typed, joined with " | "
  remark_codes text[] NOT NULL,
  dispute_reported boolean NOT NULL,
  layout_mismatch_reported boolean NOT NULL
);

CREATE OR REPLACE FUNCTION lucknow.refresh_field_remarks() RETURNS TABLE(step text, n bigint) LANGUAGE plpgsql AS $$
BEGIN
  UPDATE lucknow.vrindavan_field_remarks p
     SET remark_code = m.remark_code, remark_label = m.remark_label, severity = m.severity, dispute = m.dispute, layout_mismatch = m.layout_mismatch
    FROM lucknow.field_remark_map m
   WHERE m.spelling_key = lower(regexp_replace(btrim(p.remark_raw), '\s+', ' ', 'g'));
  IF EXISTS (SELECT 1 FROM lucknow.vrindavan_field_remarks WHERE remark_code IS NULL) THEN
    RAISE EXCEPTION 'a remark has no code: add its spelling to lucknow.field_remark_map';
  END IF;
  -- the plot a point lies in: found by location (the smallest plot when two overlap)
  UPDATE lucknow.vrindavan_field_remarks r
     SET plot_gid = x.plot, match_status = CASE WHEN x.plot IS NULL THEN 'unmatched' ELSE 'matched' END
    FROM (SELECT p.gid AS rid,
                 (SELECT l.gid FROM lucknow.vrindavan_layout l WHERE ST_Covers(ST_MakeValid(l.geom), p.geom) ORDER BY ST_Area(l.geom), l.gid LIMIT 1) AS plot
            FROM lucknow.vrindavan_field_remarks p) x
   WHERE r.gid = x.rid;
  ALTER TABLE lucknow.vrindavan_field_summary DROP CONSTRAINT IF EXISTS field_summary_plot_fk;
  TRUNCATE lucknow.vrindavan_field_summary;
  INSERT INTO lucknow.vrindavan_field_summary (plot_gid, point_count, remark_code, remark_label, remark_raw, remark_codes, dispute_reported, layout_mismatch_reported)
  SELECT plot_gid, count(*), (array_agg(remark_code ORDER BY severity, gid))[1], (array_agg(remark_label ORDER BY severity, gid))[1],
         string_agg(DISTINCT btrim(remark_raw), ' | '), array_agg(DISTINCT remark_code ORDER BY remark_code), bool_or(dispute), bool_or(layout_mismatch)
    FROM lucknow.vrindavan_field_remarks WHERE plot_gid IS NOT NULL GROUP BY plot_gid;
  ALTER TABLE lucknow.vrindavan_field_summary ADD CONSTRAINT field_summary_plot_fk FOREIGN KEY (plot_gid) REFERENCES lucknow.vrindavan_layout (gid) ON DELETE CASCADE;
  RETURN QUERY SELECT 'points'::text, count(*) FROM lucknow.vrindavan_field_remarks;
  RETURN QUERY SELECT 'points on a plot'::text, count(*) FROM lucknow.vrindavan_field_remarks WHERE plot_gid IS NOT NULL;
  RETURN QUERY SELECT 'points on no plot'::text, count(*) FROM lucknow.vrindavan_field_remarks WHERE plot_gid IS NULL;
  RETURN QUERY SELECT 'plots with a remark'::text, count(*) FROM lucknow.vrindavan_field_summary;
END $$;

GRANT SELECT ON lucknow.field_remark_map, lucknow.vrindavan_field_remarks, lucknow.vrindavan_field_summary TO upavp_geo_api, upavp_geo_geoserver;
COMMIT;
