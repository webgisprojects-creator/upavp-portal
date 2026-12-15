import { colorOfRow } from '../config/statusRows.js'
import { areaWithPlots } from '../lib/plotFigures.js'
import { withOpacity } from '../lib/dssFeatureStyle.js'
import '../style/UseBreakdown.css'

// What the plots of one status are used for: Residential, Commercial... and, inside a group, its sub-headings (Commercial: hotel,
// IT plots, shops...). Used by the chart and by the map legend, so the two always show the same list.
// uses: [{ name, area, count, subs: [{ name, area, count }] }]
const Figures = ({ area, count }) => <span className="use-breakdown__figures">{areaWithPlots(area, count, 2)}</span>

// a group with one sub-heading is one row; the sub-heading is added only when it says more than the group does
// ("Group housing" + "Group housing plots", "Institutional" + "Other institutional" stay "Group housing", "Institutional")
const singleLabel = (group, sub) => {
  if (!sub || sub === 'Not recorded') return group
  const first = group.toLowerCase().split(' ')[0]
  return sub.toLowerCase().includes(first) ? group : `${group}: ${sub}`
}

// statusColor: the colour of the status these plots are in. The square's fill is the USE, its ring is the STATUS (a white gap between
// them, so a blue ring still shows round a blue fill). No statusColor (public land has no status): no ring.
const swatchStyle = (fill, statusColor, fillOpacity) => ({
  backgroundColor: fillOpacity != null ? withOpacity(fill, fillOpacity) : fill,
  // public land: no ring, but a thin dark edge, so a pale grey square still shows on white
  boxShadow: statusColor ? `0 0 0 1.5px #fff, 0 0 0 4.5px ${statusColor}` : 'inset 0 0 0 1px rgba(55, 71, 79, 0.55)',
})

export default function UseBreakdown({ uses, statusColor, fillOpacity }) {
  if (!uses?.length) return null
  return (
    <ul className="use-breakdown" aria-label="What the plots are used for">
      {uses.map(({ name, area, count, subs }) => (
        <li key={name}>
          {subs.length > 1 ? (
            <details open={name === 'Commercial'}>
              <summary>
                <span className="use-breakdown__swatch" style={swatchStyle(colorOfRow(name), statusColor, fillOpacity)} aria-hidden="true" />
                <span className="use-breakdown__name">{name}</span>
                <Figures area={area} count={count} />
              </summary>
              <ul className="use-breakdown__subs">
                {subs.map((sub) => (
                  <li key={sub.name}>
                    <span className="use-breakdown__swatch use-breakdown__swatch--sub" style={swatchStyle(colorOfRow(sub.name), statusColor, fillOpacity)} aria-hidden="true" />
                    <span className="use-breakdown__name">{sub.name}</span>
                    <Figures area={sub.area} count={sub.count} />
                  </li>
                ))}
              </ul>
            </details>
          ) : (
            <div className="use-breakdown__single">
              <span className="use-breakdown__swatch" style={swatchStyle(colorOfRow(name), statusColor, fillOpacity)} aria-hidden="true" />
              <span className="use-breakdown__name">{singleLabel(name, subs[0]?.name)}</span>
              <Figures area={area} count={count} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
