# AMRUT symbology: where it is and how to use it

The Masterplan 2031 layer and the layout land use are drawn in the symbols of the AMRUT "Design & Standards" (Table 10 urban land use, Table 9 water bodies).
**Look things up in the dictionary, do not read the PDF again.**

| What | Where |
|---|---|
| Visual dictionary (open in a browser): every code, class, sub-class, the symbol as printed, colours, our mapping | `geoserver/amrut/index.html` |
| Machine dictionary: 217 sub-classes (code, class, sub-class, geometry, main colour, second colour, picture) | `geoserver/amrut/amrut-codes.json` |
| Class colours + our mapping (Masterplan type -> code, layout land use -> class) | `geoserver/amrut/amrut-symbols.json` |
| The symbols as printed (400 dpi) / the same with white transparent (map pattern) | `geoserver/amrut/swatches/<code>.png`, `geoserver/amrut/tiles/<code>.png` |
| Dashboard: colours, legend pictures, switch | `apps/dashboard/src/config/amrutColors.js` (generated), `amrutStyles.js` (`AMRUT_STYLES`), `apps/dashboard/src/assets/amrut/` |
| GeoServer styles (workspace Planning) | `masterplan2031_lucknow_amrut(_geom)`, `vr_landuse_amrut(_geom)`; pattern pictures in `styles/amrut/` |

## Sector land use (layer `Planning:vrindavan_landuse`)
The table has `landuse`, `class`, `subclass`, `code` (the AMRUT code). The symbol of each polygon is decided by `geoserver/tools/resolve_landuse_symbols.py`
(input `geoserver/amrut/landuse-combos.json`, a list of the kinds found in the table; output `landuse-resolution.json`). Rules, in order:
1. a valid code of the standard, when the standard puts that code in the same class as the `class` column (06/01 and 06-01l are read as 06-01);
2. a code of another class is ignored (49 polygons, e.g. Green belt with 10-01 = School: wrong in the data, listed for the GIS team in `landuse-resolution.json`, `why`);
3. no usable code: the code the other rows with the same class + sub-class carry (Park -> 17-02); "Green belt" = the Green belt row of the standard (printed without a code, we call it `27-03b`);
4. still nothing: the flat colour of the class;
5. no class, Encroachment, Existing Structure: no AMRUT symbol, the old "not recorded" look.
Result on 2004 polygons: 1369 by code, 80 Green belt, 79 by sub-class, 239 class colour only, 237 none. 54 different symbols, 30 of them with a pattern.
The style (`vr_landuse_amrut_geom`) has one rule per symbol (exact match on landuse + class + subclass + code) and, for patterned symbols, a pattern rule at 1:4300 and closer.
A new kind of polygon in the table is not matched: it gets the "not recorded" look until `landuse-combos.json` is refreshed and the tools are run again.

## Rebuild (when the mapping or the PDF changes)
0. (sector land use only) refresh `geoserver/amrut/landuse-combos.json` from the table, then `python -I geoserver/tools/resolve_landuse_symbols.py`
1. `python -I geoserver/tools/extract_amrut_swatches.py "<the PDF>"` (cuts the symbols out of the PDF; the PDF is not kept in the repo)
2. `python -I geoserver/tools/build_amrut_dictionary.py` (class colours, solid flags, mapping)
3. `python -I geoserver/tools/make_amrut_styles.py` (the four SLD files, `amrutColors.js`, the legend pictures), then `python -I geoserver/tools/make_amrut_dictionary_page.py` (the visual dictionary page)
4. Publish: `infra/geoserver-local/publish-amrut-styles.py` (header of the file has the exact commands). It uploads the pattern pictures and the four styles; no default style changes.

## Rules we follow
- Class colour = the flat symbol of the class. A Masterplan type uses the colour and picture of its own sub-class.
- Zoomed out the map shows the colour; at 1:4300 and closer the standard's pattern is drawn over it.
- No symbol in the standard (Undefined area, NIL, Road Buffer, Prohibited area, Existing Structure, Encroachment): the old colour stays.
- Same colour in the standard, told apart only by pattern: Educational / Health Services (Health gets a dashed outline), Transportation / Vacant Land, Central / State Govt.
- Not done yet: roads, rail, bridges (Tables 6-8), the point symbols. `33-13` Slaughter house was not cut out (its row is odd in the PDF).
- Undo: set `AMRUT_STYLES = false`; delete the four styles and the `styles/amrut` folder on GeoServer.
