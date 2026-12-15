-- WHAT THE PLOT IS USED FOR, stored on each plot, so the map server can colour the plot's fill by it (status map: fill = use, outline = status).
-- Adds two columns and one function. It changes NO existing column and NO existing function. Undo: db/plot-use-undo.sql.
--
-- The use is not guessed here. The rules live in ONE place, apps/server/src/utils/plotUse.js (the chart reads the same rules). A script
-- (db/tools/make_plot_use_map.mjs) runs those rules over every distinct combination of the five source columns and writes
-- db/plot-use-map.sql, which fills lucknow.plot_use_map. This function only copies the answer from that table to each plot.
--
-- ORDER, every time (also after a data load or a change to plotUse.js):
--   1. SELECT * FROM lucknow.refresh_derived();         -- nature, counts_as_property, housing_segment, property_type_inferred
--   2. node --env-file=apps/server/.env db/tools/make_plot_use_map.mjs   -- writes db/plot-use-map.sql from the CURRENT data and rules
--   3. psql --single-transaction -f db/plot-use-map.sql   -- replaces the map and runs refresh_plot_use() in ONE transaction:
--      if any property plot has no row in the map, the whole step is cancelled and nothing is changed.
SET lock_timeout = '5s';   -- adding a column needs a very short exclusive lock: give up quickly instead of making the dashboard wait

ALTER TABLE lucknow.vrindavan_layout ADD COLUMN IF NOT EXISTS use_group text, ADD COLUMN IF NOT EXISTS sub_use text;

CREATE TABLE IF NOT EXISTS lucknow.plot_use_map (
  category text, landusenam text, property_t text, property_type_inferred text, housing_segment text,
  use_group text NOT NULL, sub_use text NOT NULL
);
-- one row per combination, also when a part of the combination is empty (a plain UNIQUE would allow two rows with an empty part)
CREATE UNIQUE INDEX IF NOT EXISTS plot_use_map_combination ON lucknow.plot_use_map (
  (COALESCE(category, chr(1))), (COALESCE(landusenam, chr(1))), (COALESCE(property_t, chr(1))),
  (COALESCE(property_type_inferred, chr(1))), (COALESCE(housing_segment, chr(1))));

CREATE OR REPLACE FUNCTION lucknow.refresh_plot_use() RETURNS TABLE (what text, rows_changed bigint) LANGUAGE plpgsql AS $function$
DECLARE missing bigint; n bigint;
BEGIN
  -- same text the chart reads: trimmed, empty = none (apps/server/src/repositories/layout.repository.js)
  SELECT count(*) INTO missing
    FROM lucknow.vrindavan_layout l
   WHERE l.counts_as_property IS NOT FALSE
     AND NOT EXISTS (SELECT 1 FROM lucknow.plot_use_map m
                      WHERE m.category IS NOT DISTINCT FROM NULLIF(BTRIM(l.category), '')
                        AND m.landusenam IS NOT DISTINCT FROM NULLIF(BTRIM(l.landusenam), '')
                        AND m.property_t IS NOT DISTINCT FROM l.property_t::text
                        AND m.property_type_inferred IS NOT DISTINCT FROM l.property_type_inferred
                        AND m.housing_segment IS NOT DISTINCT FROM l.housing_segment);
  IF missing > 0 THEN
    RAISE EXCEPTION 'plot_use_map has no row for % property plots: run db/tools/make_plot_use_map.mjs again (nothing was changed)', missing;
  END IF;

  UPDATE lucknow.vrindavan_layout l SET use_group = m.use_group, sub_use = m.sub_use
    FROM lucknow.plot_use_map m
   WHERE l.counts_as_property IS NOT FALSE
     AND m.category IS NOT DISTINCT FROM NULLIF(BTRIM(l.category), '')
     AND m.landusenam IS NOT DISTINCT FROM NULLIF(BTRIM(l.landusenam), '')
     AND m.property_t IS NOT DISTINCT FROM l.property_t::text
     AND m.property_type_inferred IS NOT DISTINCT FROM l.property_type_inferred
     AND m.housing_segment IS NOT DISTINCT FROM l.housing_segment
     AND (l.use_group IS DISTINCT FROM m.use_group OR l.sub_use IS DISTINCT FROM m.sub_use);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN QUERY SELECT 'use of property plots', n;

  -- public land (parks, roads, schools...) is not a property: it has no use
  UPDATE lucknow.vrindavan_layout SET use_group = NULL, sub_use = NULL
   WHERE counts_as_property IS FALSE AND (use_group IS NOT NULL OR sub_use IS NOT NULL);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN QUERY SELECT 'public land cleared', n;
END;
$function$;
