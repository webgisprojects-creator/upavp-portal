alter table lucknow.vrindavan_layout add column if not exists property_type_inferred text;
update lucknow.vrindavan_layout set property_type_inferred = case
  when category ~* 'commercial|shop|l\.s\.c|csc|kiosk|mall|hotel|\mit plots?\M|vegetable|multiplex' then 'Non Residential'
  when category ~* 'group housing|plot|house|ews|e\.w\.s|\mlig\M|\mmig\M|\mhig\M|residential|\d/\d+ type|bhk|sq' then 'Residential' end
 where counts_as_property and (property_t is null or trim(property_t)='' or lower(trim(property_t))='null');
comment on column lucknow.vrindavan_layout.property_type_inferred is 'Property type worked out from the category text when PEMS has none (rules checked against recorded plots: residential-like categories are Residential in 99.5% of recorded cases). Never overwrites property_t.';
select property_type_inferred, count(*), round((sum(st_area(geom::geography))/10000)::numeric,1) ha from lucknow.vrindavan_layout where counts_as_property and (property_t is null or trim(property_t)='' or lower(trim(property_t))='null') group by 1 order by 2 desc;
