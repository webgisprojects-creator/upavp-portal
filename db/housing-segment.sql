-- Housing group of a plot (EWS / LIG / MIG / HIG), read from the category text ("E.W.S. 15/25 TYPE HOUSE", "L.I.G. 31/63", "HIG (HIG)").
-- The raw category has hundreds of spellings; this gives the dashboard four clean values to filter on. Safe to run again.
ALTER TABLE lucknow.vrindavan_layout ADD COLUMN IF NOT EXISTS housing_segment text;
UPDATE lucknow.vrindavan_layout SET housing_segment = CASE
  WHEN category ~* '\mews\M|e\.w\.s' THEN 'EWS'
  WHEN category ~* '\mlig\M|l\.i\.g' THEN 'LIG'
  WHEN category ~* '\mmig\M|m\.i\.g' THEN 'MIG'
  WHEN category ~* '\mhig\M|h\.i\.g' THEN 'HIG' END
WHERE counts_as_property;
COMMENT ON COLUMN lucknow.vrindavan_layout.housing_segment IS 'EWS, LIG, MIG or HIG when the category names an income group; NULL otherwise.';
SELECT housing_segment, COUNT(*) FROM lucknow.vrindavan_layout GROUP BY 1 ORDER BY 2 DESC;
