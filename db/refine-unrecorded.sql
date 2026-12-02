-- Two refinements of "Not recorded" in the Vrindavan layout (safe to run again):
--
-- 1. Shapes with NO plot number, NO type, NO category and NO status are not plots: they are road circles, dividers and leftover
--    pieces. They stop counting as properties. Small ones (< 5,000 m2) are read as part of the road, large ones as land not yet planned.
-- 2. The plot number carries a code after the slash (19B/K12, 15/GH01, 15/ITP02). Where PEMS has no type, the code gives one, but only
--    codes whose meaning is clear from the category text AND matched the recorded type in every plot that has one:
--      Residential:     K, D, B, C, A, E (lane plots and houses), GH (group housing: a residential use)
--      Non Residential: COM, COMM, CP (commercial), INS, INST (institutional), LSC, L (local shopping centre),
--                       CSC, NH (nursing home), PS, NS, SCH, HS (schools), HC (health centre), ITP (IT plot), HT (hotel plot),
--                       VP (vegetable plot), ML
--    Codes that are public land by their meaning: P = park, GB = green belt, UT and OHT = utility (not properties).
--    Left alone on purpose: PR and PH (premium housing plot, but PEMS records them Non Residential: needs the Parishad's word).
--    It never overwrites property_t.

CREATE OR REPLACE FUNCTION lucknow.refresh_layout_nature() RETURNS void LANGUAGE sql AS $function$
  UPDATE lucknow.vrindavan_layout l SET nature = r.nature, counts_as_property = COALESCE(r.counts_as_property, true)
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
      SELECT n.nature, n.counts_as_property, n.priority FROM lucknow.category_nature n
       WHERE COALESCE(trim(t.property_t), '') IN ('', 'null') AND t.category ~* n.pattern
    ) x ORDER BY x.priority LIMIT 1
  ) r ON true
  WHERE l.gid = t.gid;
$function$;

-- 3. Named blocks that are not saleable plots (private enclaves, encroachment, areas under stay, green land, offices, facilities)
INSERT INTO lucknow.category_nature (priority, pattern, nature, counts_as_property, note)
SELECT v.* FROM (VALUES
 (80, 'enclave|encro|area under stay|^vill|gandhi gram|\mkanja\M', 'village', false, 'private colony / existing village / encroachment / stay: not Parishad property'),
 (81, '^green-?\s?0|open ?land', 'park', false, 'green or open land'),
 (82, 'inspection h|sulabh|facilit|office complex|home guard|camous|campus|parishad land|housing society', 'institutional', false, 'offices, facilities and society land: not sold as plots')
) AS v(priority, pattern, nature, counts_as_property, note)
WHERE NOT EXISTS (SELECT 1 FROM lucknow.category_nature n WHERE n.pattern = v.pattern);

SELECT lucknow.refresh_layout_nature();

UPDATE lucknow.vrindavan_layout SET property_type_inferred = NULL WHERE property_type_inferred IS NOT NULL AND plot_no_ ~ '/' AND upper(substring(plot_no_ from '/\s*([A-Za-z]+)')) IN ('L','PH','HT');
UPDATE lucknow.vrindavan_layout SET property_type_inferred = CASE
  WHEN upper(substring(plot_no_ from '/\s*([A-Za-z]+)')) IN ('K', 'D', 'B', 'C', 'A', 'E', 'GH') THEN 'Residential'
  WHEN upper(substring(plot_no_ from '/\s*([A-Za-z]+)')) IN ('COM', 'COMM', 'CP', 'INS', 'INST', 'LSC', 'L', 'CSC', 'NH', 'PS', 'NS', 'SCH', 'HS', 'HC', 'ITP', 'HT', 'VP', 'ML') THEN 'Non Residential'
  WHEN upper(trim(plot_no_)) IN ('COMMERCIAL', 'MULTIPLEX') THEN 'Non Residential'
  WHEN upper(trim(plot_no_)) = 'RESIDENTIAL' THEN 'Residential' END
WHERE counts_as_property AND property_type_inferred IS NULL
  AND (property_t IS NULL OR trim(property_t) = '' OR lower(trim(property_t)) = 'null');

-- group housing is residential even though PEMS records the typed ones as Non Residential: read the untyped ones as Residential
UPDATE lucknow.vrindavan_layout SET property_type_inferred = 'Residential' WHERE counts_as_property AND property_type_inferred = 'Non Residential' AND (category ~* 'group housing' OR upper(substring(plot_no_ from '/\s*([A-Za-z]+)')) = 'GH') AND COALESCE(trim(property_t),'') IN ('','null');
UPDATE lucknow.vrindavan_layout SET property_type_inferred = NULL WHERE NOT counts_as_property AND property_type_inferred IS NOT NULL;

SELECT counts_as_property, nature, COALESCE(property_type_inferred, '-') inferred, COUNT(*) plots,
       round((SUM(ST_Area(geom::geography)) / 10000)::numeric, 1) ha
FROM lucknow.vrindavan_layout
WHERE COALESCE(trim(property_t), '') IN ('', 'null')
GROUP BY 1, 2, 3 ORDER BY ha DESC;

-- 4. The same word typed on several lines ("Vacant" three times) is one value
UPDATE lucknow.vrindavan_layout SET property_t = 'Vacant' WHERE property_t ~* '^\s*(vacant\s*)+$' AND property_t <> 'Vacant';
