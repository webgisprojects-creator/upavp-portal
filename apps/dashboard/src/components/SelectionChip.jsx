import { X } from 'lucide-react'
import { LAYOUT_FIELDS } from '../config/layoutFields.js'
import { PROPERTY_TYPE_LABEL } from '../config/fieldNames.js'

const KIND = {
  [LAYOUT_FIELDS.propertyType]: PROPERTY_TYPE_LABEL,
  [LAYOUT_FIELDS.propertyStatus]: 'Allotment status',
  scheme: 'Scheme',
}
const shown = (name) => (name === 'Null' || name === 'Unspecified' || name === 'Other or unspecified' ? 'Not recorded' : name)

// Says what is highlighted on the map and lets the viewer clear it. The highlight stays when the map is zoomed in or out
// (the chart beside the map changes its categories at zoom 16, the highlight does not), so the viewer must be able to see
// what it is and remove it.
function SelectionChip({ selection, onClear }) {
  if (!selection) return null
  const kind = KIND[selection.categoryProperty] ?? 'Land use'
  return (
    <div className="selection-chip" role="status">
      <span className="selection-chip__swatch" aria-hidden="true" />
      <span>Highlighted: <strong>{kind}: {shown(selection.className)}</strong>{selection.subClassName ? ` / ${shown(selection.subClassName)}` : ''}</span>
      <button type="button" aria-label="Clear the highlight" onClick={onClear}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

export default SelectionChip
