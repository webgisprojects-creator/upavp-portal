import { LAYOUT_FIELDS } from '../config/layoutFields.js'

function escapeCqlValue(value) {
  return String(value).replaceAll("'", "''")
}

export function buildChartHighlightFilter(selection, scopeFilter = '') {
  const { categoryProperty = 'class', className } = selection
  const trimmedProperty = `strTrim(${categoryProperty})`
  const normalizedProperty = `strToLowerCase(${trimmedProperty})`
  let filter

  const fromCategory = categoryProperty === LAYOUT_FIELDS.propertyType ? /^(.*) \(from category\)$/.exec(className) : null
  if (fromCategory) {
    filter = `(${categoryProperty} IS NULL OR ${trimmedProperty}='' OR ${normalizedProperty}='null') AND property_type_inferred='${escapeCqlValue(fromCategory[1])}' AND counts_as_property = true`
  } else if (categoryProperty === LAYOUT_FIELDS.propertyType && className === 'Wrong type in PEMS') {
    // PEMS typed something that is not a type: a status word ("Vacant") or a number ("5425")
    filter = `(${normalizedProperty} IN ('vacant','alloted','allotted') OR strMatches(${trimmedProperty}, '^[0-9]+$')) AND counts_as_property = true`
  } else if (categoryProperty === LAYOUT_FIELDS.propertyType && className === 'Null') {
    // parks, schools, utilities and roads have no property type by nature: they are public land, not "not recorded"
    filter = `(${categoryProperty} IS NULL OR ${trimmedProperty}='' OR ${normalizedProperty}='null') AND counts_as_property = true`
  } else if (categoryProperty === LAYOUT_FIELDS.propertyType) {
    filter = `${normalizedProperty}='${escapeCqlValue(className.toLowerCase())}'`
  } else if (categoryProperty === LAYOUT_FIELDS.propertyStatus && className === 'Status not recorded') {
    // public land has its own class in the chart, so it is not part of this one
    filter = `(${categoryProperty} IS NULL OR ${trimmedProperty}='' OR ${normalizedProperty}='null') AND counts_as_property = true`
  } else if (categoryProperty === LAYOUT_FIELDS.propertyStatus && className === 'Other status') {
    filter = `${trimmedProperty}<>'' AND ${normalizedProperty} NOT IN ('alloted','vacant','null') AND counts_as_property = true`
  } else if (categoryProperty === LAYOUT_FIELDS.propertyStatus && className === 'Public land') {
    filter = 'counts_as_property = false'
  } else if (categoryProperty === LAYOUT_FIELDS.propertyStatus) {
    filter = `${normalizedProperty}='${escapeCqlValue(className.toLowerCase())}'`
  } else {
    filter = `${trimmedProperty}='${escapeCqlValue(className)}'`
  }

  if (scopeFilter) filter += ` AND (${scopeFilter})`

  if (selection.subClassName && selection.subClassProperty) {
    const property = selection.subClassProperty
    const trimmedSubclass = `strTrim(${property})`
    if (selection.subClassName === 'Unspecified') {
      filter += ` AND (${property} IS NULL OR ${trimmedSubclass}='' OR strToLowerCase(${trimmedSubclass})='unspecified')`
    } else {
      filter += ` AND ${trimmedSubclass}='${escapeCqlValue(selection.subClassName)}'`
    }
  }

  return filter
}
