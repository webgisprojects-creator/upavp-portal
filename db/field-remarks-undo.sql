-- Undo of db/field-remarks.sql: removes the three tables and the function. Nothing else was touched.
BEGIN;
SET LOCAL ROLE upavp_geo_owner;
DROP FUNCTION IF EXISTS lucknow.refresh_field_remarks();
DROP TABLE IF EXISTS lucknow.vrindavan_field_summary;
DROP TABLE IF EXISTS lucknow.vrindavan_field_remarks;
DROP TABLE IF EXISTS lucknow.field_remark_map;
COMMIT;
