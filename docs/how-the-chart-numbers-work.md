# How the chart and legend numbers are made (easy words)

**One table. One row = one plot.** Table: `lucknow.vrindavan_layout` (19,197 rows). Nothing else is used for the numbers.

## The 5 steps
1. **Public land or property?** Column `counts_as_property` (made by `lucknow.refresh_derived()` from the rule table `lucknow.category_nature`).
   - `false` = public land (park, road, school site, utility...). Its kind is in column `nature`. → chart box "Public land". 938 plots.
   - otherwise = a property plot. 18,259 plots.
   - The words rule (school, park, road...) is used ONLY when column `property_t` is empty. If `property_t` has a value, the plot is a property.
2. **Status** (property plots only): column `status`. "Alloted" → Alloted. "Vacant" → Vacant. Empty → "Status not recorded". Any other text (only "Others") → "Other status".
3. **Use** (property plots only): the free text in column `category` (also `landusenam`, `property_t`, `property_type_inferred`) is read by the rules in `apps/server/src/utils/plotUse.js`. Result = use group (Residential, Commercial...) and sub-heading. For EWS/LIG/MIG/HIG the column `housing_segment` is used.
4. **Plots** = number of rows (`COUNT(*)`).
5. **Area** = the plot shape (`geom`) measured on the earth, in hectares: `SUM(ST_Area(geom::geography)) / 10000`.

The server runs ONE query (`apps/server/src/repositories/layout.repository.js`, function `getLayoutChartData`) that groups rows by scheme, sector, property_t, status, counts_as_property, nature, category... then the dashboard adds the groups up.

## Check it yourself (paste in psql or pgAdmin; these only read)
```sql
-- 1. all plots, public land, property plots            -> 19,197 / 938 / 18,259
SELECT count(*) AS all_plots,
       count(*) FILTER (WHERE counts_as_property IS FALSE)     AS public_land,
       count(*) FILTER (WHERE counts_as_property IS NOT FALSE) AS property_plots
FROM lucknow.vrindavan_layout;

-- 2. status of the property plots                      -> Alloted 14,642 | empty 3,594 | Vacant 20 | Others 3
SELECT status, count(*) AS plots, round(sum(ST_Area(geom::geography)) / 10000, 2) AS ha
FROM lucknow.vrindavan_layout WHERE counts_as_property IS NOT FALSE GROUP BY status ORDER BY plots DESC;

-- 3. what the 20 Vacant plots are (the raw text, before the rules)
SELECT category, count(*) AS plots, round(sum(ST_Area(geom::geography)) / 10000, 2) AS ha
FROM lucknow.vrindavan_layout WHERE counts_as_property IS NOT FALSE AND status = 'Vacant' GROUP BY category ORDER BY plots DESC;

-- 4. public land by kind
SELECT nature, count(*) AS plots, round(sum(ST_Area(geom::geography)) / 10000, 2) AS ha
FROM lucknow.vrindavan_layout WHERE counts_as_property IS FALSE GROUP BY nature ORDER BY ha DESC;
```

## The numbers add up
- 19,197 = 18,259 property + 938 public land
- 18,259 = 14,642 Alloted + 3,594 no status + 20 Vacant + 3 Others
- Total area 836.5 ha = 410.25 property + 426.26 public land

## Things the department should confirm (the data cannot answer these)
1. **3,594 plots (202.75 ha) have no status.** Half of the property area. Are they unsold, unknown, or just not entered?
2. **A school or nursing home with no `property_t` counts as public land (150 plots, 104.5 ha); with a `property_t` it counts as a property.** Is that the right rule?
3. **"PLOT" and "31/63 TYPE HOUSE" are read as Residential.** 3,473 houses have no EWS/LIG/MIG/HIG written, so they stay "group not stated".
4. **Which category words count as Commercial** (hotel, CSC, petrol pump, IT plot...).

## The rows under each status: Residential, Non-residential, Type not recorded
They come from ONE column: `property_t`. Nothing is guessed from the plot's text.
- `property_t` = "Residential" → **Residential**
- `property_t` = "Non Residential" → **Non-residential**
- anything else (empty, "Vacant", "Others", "5425") → **Type not recorded**

**Plain SQL (the app gives exactly the same numbers):**
```sql
WITH p AS (
  SELECT CASE WHEN lower(btrim(status)) = 'alloted' THEN 'Alloted'
              WHEN lower(btrim(status)) = 'vacant'  THEN 'Vacant'
              WHEN status IS NULL OR btrim(status) IN ('', 'null') THEN 'Status not recorded'
              ELSE 'Other status' END AS status_name,
         CASE WHEN lower(btrim(property_t)) = 'residential' THEN 'Residential'
              WHEN regexp_replace(lower(btrim(property_t)), '\s+', ' ', 'g') IN ('non residential', 'non-residential') THEN 'Non-residential'
              ELSE 'Type not recorded' END AS row_name,
         ST_Area(geom::geography) / 10000.0 AS ha
  FROM lucknow.vrindavan_layout WHERE counts_as_property IS NOT FALSE)
SELECT status_name, row_name, count(*) AS plots, round(sum(ha)::numeric, 2) AS ha
FROM p GROUP BY 1, 2 ORDER BY 1, 2;
```
The file `docs/status-rows-counts.csv` lists every status and `property_t` value with its plots and hectares.

Note: `property_t` has no Commercial or Institutional value, so the panel cannot show them. They exist only as words in the `category` text.
