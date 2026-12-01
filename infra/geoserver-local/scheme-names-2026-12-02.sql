\set ON_ERROR_STOP 1
BEGIN;
-- keep the values as they were, for undoing
CREATE TABLE lucknow_backup.scheme_names_before_20261202 AS
  SELECT 'vrindavan_layout'::text AS source, gid::bigint, scheme::text AS name FROM lucknow.vrindavan_layout
  UNION ALL SELECT 'vrindavan_scheme_boundary', gid::bigint, yojana_num::text FROM lucknow.vrindavan_scheme_boundary;

-- one spelling of each Yojana, in the plots and in the scheme boundary
CREATE TEMP TABLE names(old text PRIMARY KEY, new text) ON COMMIT DROP;
INSERT INTO names VALUES
  ('Vrindavan Yojna 1', 'Vrindavan Yojana No.-1'), ('Vrindavan Yojna 2- Part 1', 'Vrindavan Yojana No.-2, Part-I'),
  ('Vrindavan Yojna 2- Part 2', 'Vrindavan Yojana No.-2, Part-II'), ('Vrindavan Yojna 3', 'Vrindavan Yojana No.-3'), ('Vrindavan Yojna 4', 'Vrindavan Yojana No.-4'),
  ('Vrindavan Yojana 1', 'Vrindavan Yojana No.-1'), ('Vrindavan Yonjna 2 Part 1', 'Vrindavan Yojana No.-2, Part-I'),
  ('Vrindavan Yojana 2 Part 2', 'Vrindavan Yojana No.-2, Part-II'), ('Vrindavan Yojana 3', 'Vrindavan Yojana No.-3'), ('Vrindavan Yojana 4', 'Vrindavan Yojana No.-4');
UPDATE lucknow.vrindavan_layout t SET scheme = n.new FROM names n WHERE trim(t.scheme) = n.old;
UPDATE lucknow.vrindavan_scheme_boundary t SET yojana_num = n.new FROM names n WHERE trim(t.yojana_num) = n.old;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM lucknow.vrindavan_layout WHERE coalesce(trim(scheme), '') <> '' AND scheme !~ '^Vrindavan Yojana No\.-[1-4](, Part-I{1,2})?$')
    OR EXISTS (SELECT 1 FROM lucknow.vrindavan_scheme_boundary WHERE yojana_num !~ '^Vrindavan Yojana No\.-[1-4](, Part-I{1,2})?$')
  THEN RAISE EXCEPTION 'a scheme name was not recognised: nothing changed'; END IF;
END $$;
COMMIT;
SELECT coalesce(scheme, '(not recorded)') AS plots_scheme, count(*) FROM lucknow.vrindavan_layout GROUP BY 1 ORDER BY 1;
SELECT yojana_num AS boundary_scheme FROM lucknow.vrindavan_scheme_boundary ORDER BY 1;
