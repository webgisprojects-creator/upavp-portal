-- Undo of db/amenities.sql
BEGIN;
SET LOCAL ROLE upavp_geo_owner;
DROP TABLE IF EXISTS lucknow.vrindavan_amenities;
COMMIT;
