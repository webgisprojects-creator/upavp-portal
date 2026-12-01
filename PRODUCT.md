# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## What it is

The geo portal of the U.P. Awas Vikas Parishad (UP Housing and Development Board), built with the Remote Sensing Applications Centre, Uttar Pradesh. It puts every scheme's layout, plots, roads, boundaries and statutory lines on one map, and lets officers analyse the plots (land use, allotment status, payment) and look up any parcel. First scheme: Vrindavan Yojana, Lucknow (about 19,000 plots in 19 sectors and 5 scheme parts). Many more schemes and cities will follow, so everything must work for "any scheme", not just this one.

It is a working pilot for officers. It is never called a demo anywhere on screen.

## Users and what they need

- **Director / senior administrator (IAS):** a glance answer. How much is allotted, vacant, unpaid; where; which scheme needs attention. Reads on a laptop and on a phone, in meetings. Needs headline numbers first, map second, details on demand.
- **Engineer / planner:** checks layout against the Masterplan, roads and widths, statutory lines (Dhara 28/32), boundaries. Needs correct symbology, exact values, labels at the right scale, parcel and road details.
- **EMO / estate office staff:** allotment, status, payment, property records. Needs fast parcel and property-ID lookup, filters that narrow step by step, and an exportable list.
- **Sales / marketing strategist:** which plots and house types are vacant and where, by type and size. Needs filters by category, type and area, and a map that shows availability.
- **Administrative officer:** reports and exports; needs clear numbers and a trustworthy record of what is recorded and what is missing.

## Where the data comes from (read this before judging any value)

- Layout geometry and most attributes: the architect-planners' MIS records, filled by hand. Category text is free text ("EWS 30/40 TYPE", "PLOTS OF 180 SQ. M", "31/63 TYPE HOUSE"): the numbers are drafting conventions (unit area / plot area in square metres), not codes, and the same thing is spelled many ways.
- Allotment, property type, payment: PEMS (property and estate management), entered by the EMOs. Not joined for every parcel: some parcels have no record. "Not recorded" is real information, not an error, and must always be shown as such (white with a diagonal hatch), never hidden or called null.
- A road drawn inside the plot layout is not a plot. Railway land is not the railway line.
- The vector layers are a few metres off the imagery (known, not to be shifted until control points exist).

## Principles

- Operate mode: scanability, consistency and trust beat decoration. Brand shows in precise detail (the UPAVP seal, calm institutional colour).
- Numbers first for decision makers, map first for field staff; both reachable in one tap.
- Every filter shows how many parcels remain; an empty result says why and how to widen it.
- Never print raw database words (null, gid, NaN) to a person.
- Works on a phone: bottom sheets, thumb-size controls, no hover-only actions.
- Government public-sector tone: plain English, short, no slang, Hindi-friendly spacing.

## Constraints

- Do not break the structure that other parts call; change by layers and release in small steps.
- Imagery and any official data stay out of the public GitHub repository.
- No Claude or tool attribution in code, commits or pull requests.
- Accessibility: WCAG 2.2 AA contrast, keyboard use, visible focus; colour is never the only signal (patterns and labels back it up).

## Open decisions (unconfirmed)

- Languages: English only for now; Hindi labels possibly later.
- Whether the director's view is a separate landing summary or the existing chart panel redesigned.
