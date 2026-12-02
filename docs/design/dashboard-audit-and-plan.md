# Dashboard: audit, design plan and build order

Measured on the running dashboard at 1440, 1100, 768 and 390 px wide (2026-12-02), before the redesign started.

## 1. Audit: what is wrong

**Layout and responsiveness**
- On a phone the map starts 420 px down the page and is 366 px tall; at 1100 px wide the toolbar wraps and the map is only 460 px tall. The map is the product and it gets the leftovers.
- No real mobile design: the three columns just stack. The layer list, chart, filters and records all compete on one long page.
- Nothing is a "screen" with a clear job: finding a plot, understanding a layer, analysing the scheme and reading records are mixed together.

**Visual language**
- Three unrelated styles: pale-blue photo header, white cards, and a black DSS panel. No tokens, 14 different greys, each control sized by hand.
- 49 text items under 12 px (11 px and 10 px are the main UI sizes); the `▾` chevrons are text characters, not icons.
- Icons are hand-drawn SVG fragments, inconsistent weight; "minimise" is a `^` character.

**Usability**
- 24 to 27 controls are under 32 px tall (search fields 30 px, buttons 30 to 31 px, layer toggles 20 px). Touch needs 44 px.
- The two search boxes (village/gata and scheme/sector/plot) are the most important action but look like form leftovers. Same for Measure, Export, Basemap: three different dropdown styles.
- The numbers a director wants (allotted, vacant, unpaid, area) only appear after opening DSS.
- "Sign out" sits beside the name as a loose button.
- Footer text 3.6:1 contrast (needs 4.5:1).

**What is fine and stays**: every control has an accessible name; the map symbology, legend content, popups, DSS logic and data structure. We keep the data and behaviour and replace the shell and the look.

## 2. Who uses it and what each screen is for

| Person | First question | Screen |
|---|---|---|
| Director / IAS | How much is allotted, vacant, unpaid? Where? | **Overview**: headline figures, scheme split, one tap to the map |
| Planner / engineer | What is here, how wide, which zone, how does it match the Masterplan? | **Map** with layers, legend, popup |
| EMO / estate officer | Which plot, who holds it, has it been paid? | **Find** (plot, property id, gata) and **Records** |
| Sales / marketing | Which house types and plots are free, where? | **Analysis** (DSS filters) |
| Administrative officer | A list I can send | **Records** export |

## 3. Design language (tokens in `src/style/tokens.css`)

- Colour: deep civic blue (UPAVP seal) for structure, cool slate neutrals, colour only for meaning (status, land use). White panels on a pale slate ground. One light theme everywhere, no black panels.
- Type: system stack with Devanagari fallback, 12 / 13 / 15 / 18 / 24 px; nothing under 12 px; figures use tabular numbers.
- Shape: 8 px controls, 12 px panels, one soft shadow for panels and one for floating things.
- Controls: 40 px high on desktop, 44 px on touch. One button set (primary, secondary, quiet, icon), one field style, one menu style for every dropdown.
- Icons: one library (Lucide), 16 / 20 px, same stroke; minimise, close, expand, filter, layers, search, ruler, download, user, map are all drawn from it.
- Motion: 120 to 200 ms, ease-out, off when the viewer asks for reduced motion.

## 4. Screen structure

**Desktop (1100 px and wider)**: slim app bar (identity, scheme switcher, Find, Analysis, Basemap, Measure, Export, profile menu). Left panel layers, centre map, right panel insights, each collapsible. The page is exactly one screen tall.

**Tablet (700 to 1100 px)**: map full width; layers and insights open as side drawers over the map.

**Phone (under 700 px)**: the map fills the screen under the app bar. A bottom tab bar (Map, Layers, Find, Analysis, More) opens each as a sheet that covers at most 75 percent and can be dragged or closed; thumb-size controls; the legend is a button, not a floating card.

**Profile menu**: avatar button at the right of the app bar. It holds name and role, Sign out, and later: language, help, about. Sign out is never a loose button.

**States everywhere**: loading skeletons instead of blank panels; "No plots match. Widen: Sector 12, Land use" with one tap to clear a filter; errors say what happened and how to retry; "Not recorded" is always the hatched white swatch plus the words.

## 5. Build order (each step previewed locally, then released)

1. Foundation: tokens, header, one-screen shell, collapsible panels, light DSS panels, icon set. *(done, on branch)*
2. App bar rebuilt: profile menu with Sign out, one consistent menu style for Measure, Export, Basemap; everything 40 px; chevrons as icons; no text under 12 px.
3. Find: one panel with tabs (Plot: scheme / sector / plot, and Gata: village / gata number); later property-id search.
4. Phone and tablet: bottom tab bar and sheets, drawers, legend button.
5. Overview screen for the director: headline figures, scheme split, vacant plots, payment, tap through to map or analysis.
6. States: loading, empty and error messages for search, layers, DSS and records.
7. Polish pass and an accessibility pass (contrast 4.5:1, keyboard, focus, reduced motion), then re-measure the same numbers as in section 1.

Success is measured by the same checks: map at least 60 percent of the screen height on a phone, no control under 40 px, nothing under 12 px, no horizontal scroll, all text 4.5:1.
