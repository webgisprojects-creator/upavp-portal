-- Two measured columns for the plot analyses (safe to run again; run it again after plots or roads are reloaded):
--   plot_area_m2        the plot's own area from its shape (the area typed into PEMS is empty for most plots)
--   main_road_width_m   width of the widest road within 6 m of the plot, from the roads layer (labels like "18M Wide Road").
--                       It stands in for the main access road: the layout has no main-access-road value for almost every plot.
ALTER TABLE lucknow.vrindavan_layout ADD COLUMN IF NOT EXISTS plot_area_m2 numeric;
ALTER TABLE lucknow.vrindavan_layout ADD COLUMN IF NOT EXISTS main_road_width_m numeric;

UPDATE lucknow.vrindavan_layout SET plot_area_m2 = round(ST_Area(ST_Transform(geom, 32644))::numeric, 1);

CREATE TEMP TABLE plot_geom AS SELECT gid, ST_Transform(geom, 32644) g FROM lucknow.vrindavan_layout WHERE counts_as_property;
CREATE INDEX ON plot_geom USING gist (g);
CREATE TEMP TABLE road_geom AS
  SELECT (regexp_match(row_label, '^([0-9.]+)M'))[1]::numeric w, ST_Transform(geom, 32644) g
  FROM lucknow.vrindavan_roads WHERE row_label ~ '^[0-9.]+M';
CREATE INDEX ON road_geom USING gist (g);

UPDATE lucknow.vrindavan_layout l SET main_road_width_m = x.w
FROM (SELECT p.gid, max(r.w) w FROM plot_geom p JOIN road_geom r ON ST_DWithin(p.g, r.g, 6) GROUP BY 1) x
WHERE l.gid = x.gid;

COMMENT ON COLUMN lucknow.vrindavan_layout.plot_area_m2 IS 'Plot area in square metres, measured from the shape (UTM 44N).';
COMMENT ON COLUMN lucknow.vrindavan_layout.main_road_width_m IS 'Width in metres of the widest road within 6 m of the plot (roads layer); stands in for the main access road.';
SELECT count(*) plots, count(main_road_width_m) with_road_width, count(*) FILTER (WHERE main_road_width_m >= 18) wide_18, count(*) FILTER (WHERE main_road_width_m >= 24) wide_24 FROM lucknow.vrindavan_layout WHERE counts_as_property;
