const pemsFields = new Set([
  'gid',
  'id',
  'district_n',
  'layout_n',
  'plot_no_',
  'category',
  'area_sq_m',
  'sector',
  'sr_no_',
  'property_t',
  'zone',
  'emo',
  'district',
  'scheme',
  'category_1',
  'property_n',
  'propertyco',
  'area',
  'name',
  'floorno',
  'enclavena',
  'paidamount',
  'status',
])

const hiddenLayoutFields = new Set(['geometry', 'geom', 'gid', 'id', 'nature', 'counts_as_property', 'property_type_inferred'])

const NATURE_WORDS = {
  park: 'a park or open space', 'green-belt': 'green belt', institutional: 'a school, hospital or community building', utility: 'a utility (tank, substation, toilet, parking)',
  road: 'a road inside the layout', 'railway-land': 'railway land', water: 'a canal or water body', village: 'an existing village area or encroachment', reserved: 'land not yet planned',
}

// one plain sentence about what the clicked plot is, for people who do not know the data: public land is not a property for sale,
// and a type worked out from the category is not a PEMS record
export function plotNote(properties) {
  const nature = properties?.nature
  if (nature && NATURE_WORDS[nature]) return { tone: 'public', text: `Public land: ${NATURE_WORDS[nature]}. It is drawn on the map but is not a property for sale, so nothing more is recorded for it.` }
  const inferred = properties?.property_type_inferred
  const recorded = String(properties?.property_t ?? '').trim()
  if (inferred && (!recorded || recorded.toLowerCase() === 'null')) return { tone: 'inferred', text: `Property type not recorded in PEMS. Read as ${inferred} from its plot number or category.` }
  return null
}

export function filterLayoutPopupProperties(properties, informationType) {
  return Object.entries(properties).filter(([key]) => {
    const field = key.toLowerCase()
    if (hiddenLayoutFields.has(field)) return false
    return informationType === 'PEMS' ? pemsFields.has(field) : !pemsFields.has(field)
  })
}
