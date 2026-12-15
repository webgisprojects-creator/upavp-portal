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

## Rebuild (when the mapping or the PDF changes)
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
