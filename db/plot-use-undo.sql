-- Undo of db/plot-use.sql. Run it ONLY after the dashboard no longer asks for the style 'vrindavan_layout_status_use' (that style reads
-- use_group and sub_use: dropping them while it is in use makes every map request that uses it fail).
SET lock_timeout = '5s';
DROP FUNCTION IF EXISTS lucknow.refresh_plot_use();
DROP TABLE IF EXISTS lucknow.plot_use_map;
ALTER TABLE lucknow.vrindavan_layout DROP COLUMN IF EXISTS use_group, DROP COLUMN IF EXISTS sub_use;
