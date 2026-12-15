// The rows the status chart and its legend show under each status. They come from ONE column: `property_t` (the property type PEMS
// records for the plot), read exactly as it is:
//   Residential       property_t = "Residential"
//   Non-residential   property_t = "Non Residential"
//   Type not recorded property_t is empty, or says something that is not a type ("Vacant", "Others", "5425")
// Nothing is guessed from the plot's text (`category`): the rows are what the record says. The colours are the Property type colours.
import { DSS_THEMES } from './dssThemes.js'

export const STATUS_ROWS = {
  residential: 'Residential',
  nonResidential: 'Non-residential',
  notRecorded: 'Type not recorded',
}
// the order the rows are listed in, under every status
export const STATUS_ROW_ORDER = [STATUS_ROWS.residential, STATUS_ROWS.nonResidential, STATUS_ROWS.notRecorded]

export function statusRowOf(propertyType) {
  const type = String(propertyType ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (type === 'residential') return STATUS_ROWS.residential
  if (type === 'non residential' || type === 'non-residential') return STATUS_ROWS.nonResidential
  return STATUS_ROWS.notRecorded
}

const propertyTypeColor = (key) => DSS_THEMES.propertyType.classes.find((item) => item.key === key).color
export const STATUS_ROW_COLORS = {
  [STATUS_ROWS.residential]: propertyTypeColor('residential'),
  [STATUS_ROWS.nonResidential]: propertyTypeColor('non residential'),
  [STATUS_ROWS.notRecorded]: '#9aa3ab', // the grey "not recorded" has in charts (the map draws it white and hatched)
}
export const colorOfRow = (name) => STATUS_ROW_COLORS[name] ?? '#9aa3ab'
