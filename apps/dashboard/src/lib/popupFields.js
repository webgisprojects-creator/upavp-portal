import { LAND_USE_LABEL, PROPERTY_TYPE_LABEL } from '../config/fieldNames.js'
// What the click popup shows for each layer: readable names, no internal columns, no empty rows.
import { masterplanClass } from '../config/masterplanClasses.js'
import { REMARK_NOTE } from '../config/fieldRemarks.js'

const INTERNAL = new Set(['gid', 'id', 'objectid', 'fid', 'geom', 'geometry', 'bbox', 'lat', 'long', 'shape_leng', 'remarks'])
// placeholders the data uses for "nothing" are never shown
const empty = (value) => value == null || /^(|null|nil|n\/a|na)$/i.test(String(value).trim())

const money = (value) => (empty(value) || !Number.isFinite(Number(value))
  ? null
  : `₹ ${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)

export function masterplanRows(properties) {
  const { name, group } = masterplanClass(properties.type)
  return [['Proposed land use', name], ['Category', group]].filter(([, value]) => !empty(value))
}

// the record returned by the DSS API for a selected plot
export function dssRows(record) {
  const source = record.sourceValues ?? record
  const always = new Set(['Plot number', LAND_USE_LABEL, 'Allotment status', 'Unique property ID'])
  return [
    ['Plot number', record.plotNumber ?? source.plot_no_],
    ['Scheme', record.scheme],
    ['Sector', record.sector],
    [LAND_USE_LABEL, record.mainCategory],
    [PROPERTY_TYPE_LABEL, source.property_t],
    ['Category', source.category || source.category_1],
    ['Housing group', source.housing_group], // EWS / LIG / MIG / HIG / Group Housing, only when the plot has one
    ['Allotment status', source.status],
    ['Unique property ID', source.uniqueprop],
    ['Property cost', money(record.propertyCost)],
    ['Paid amount', money(record.paidAmount)],
    ['Recorded area', source.area],
    // the field team's inspection remark of this plot: only what it adds, only when the plot has one
    ['Field inspection remark (unverified)', source.field_remark],
    ['Field note (as typed)', source.field_remark_text && source.field_remark_text !== source.field_remark ? source.field_remark_text : null],
    ['Field points on this plot', Number(source.field_remark_points) > 1 ? source.field_remark_points : null],
    ['About this remark', source.field_remark ? REMARK_NOTE : null],
  ].map(([name, value]) => [name, empty(value) && always.has(name) ? 'Not recorded' : value])
    .filter(([, value]) => !empty(value))
}

// measurements left over from the drawing software, in unstated units
const DRAWING_COLUMNS = new Set(['shape_area', 'shape_le_1', 'perimeter'])
// the other cities' layers: database column -> words
const COLUMN_NAMES = {
  scheme_na: 'Scheme', scheme_name: 'Scheme', village_na: 'Village', vill_name: 'Village', area_in_ac: 'Area (acre)', area_in_ha: 'Area (hectare)',
  area_in_hec: 'Area (hectare)', area_ha: 'Area (hectare)', class: 'Land use', subclass: 'Sub-class', sub_class: 'Sub-class', gata_no: 'Gata number',
  khasra_no: 'Khasra number', district: 'District', tehsil: 'Tehsil',
}

// the columns that mean something for each boundary / road layer: [column, name shown]
const LAYER_FIELDS = {
  'vrindavan-roads': [['row_label', 'Road width']],
  'vrindavan-landuse': [['landuse', 'Land use'], ['subclass', 'Sub-class'], ['sector_name', 'Sector'], ['built_status', 'Built or not'], ['landuse_code', 'Code'], ['area_ha', 'Area (hectare)']],
  'vrindavan-railway': [['rail_type', 'Type']],
  'vrindavan-sector-boundary': [['sector_no_', 'Sector']],
  'vrindavan-scheme-boundary': [['yojana_num', 'Scheme']],
  'vrindavan-village-boundary': [['name', 'Village']],
  'dhara-28': [['name', 'Boundary'], ['villages', 'Villages'], ['area_ha', 'Area (hectare)']],
  'dhara-32': [['name', 'Boundary'], ['villages', 'Villages'], ['area_ha', 'Area (hectare)']],
  'vrindavan-village-cadastral': [['vill_name', 'Village'], ['revenue_vi', 'Revenue village'], ['gata_no', 'Gata number'], ['category', 'Land type'], ['area_ha', 'Area (hectare)']],
}

// the acquisition status of a village plot: which Dhara it is notified under, and the land figures of each notification
// (land is written in the notification's own units, e.g. 2-12-0-0, and is shown exactly as written)
function cadastralNotification(properties) {
  const yes = (value) => value === true || /^(t|true)$/i.test(String(value))
  const rows = [['Notification', empty(properties.notification) ? 'Not recorded' : properties.notification]]
  if (yes(properties.in_dhara28) || yes(properties.in_dhara32)) {
    rows.push(['Under Dhara 28', yes(properties.in_dhara28) ? 'Yes' : 'No'], ['Under Dhara 32', yes(properties.in_dhara32) ? 'Yes' : 'No'])
    for (const [column, name] of [['dhara32_total_land', 'Total land (as notified)'], ['dhara32_proposed', 'Proposed for acquisition'], ['dhara32_acquired', 'Acquired']]) {
      if (!empty(properties[column])) rows.push([name, properties[column]])
    }
  }
  return rows
}

export function layerRows(layerId, properties) {
  const fields = LAYER_FIELDS[layerId]
  if (!fields) return genericRows(properties)
  const rows = fields.map(([column, name]) => [name, properties[column]]).filter(([, value]) => !empty(value))
  if (layerId === 'vrindavan-village-cadastral') {
    return [...rows.filter(([name]) => !(name === 'Revenue village' && rows.some(([other]) => other === 'Village'))), ...cadastralNotification(properties)]
  }
  // the village appears once even when both spelling columns are filled
  return rows.filter(([name]) => !(name === 'Revenue village' && rows.some(([other]) => other === 'Village')))
}

// other layers: no internal columns, no empty or zero placeholders
export function genericRows(properties) {
  const rows = []
  const seen = new Set()
  for (const [key, value] of Object.entries(properties)) {
    const column = key.toLowerCase()
    if (INTERNAL.has(column) || DRAWING_COLUMNS.has(column) || empty(value) || Number(value) === 0) continue
    const name = COLUMN_NAMES[column] ?? key
    if (seen.has(name)) continue // two spellings of the same area column are shown once
    seen.add(name)
    // long database decimals are rounded for reading
    rows.push([name, typeof value === 'number' || /^-?\d+\.\d{3,}$/.test(String(value)) ? Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : value])
  }
  return rows
}
