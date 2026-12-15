import { LAYOUT_FIELDS } from '../config/layoutFields.js'

function escapeCqlValue(value) {
  return String(value).replaceAll("'", "''")
}

export function buildChartHighlightFilter(selection, scopeFilter = '') {
  const { categoryProperty = 'class', className } = selection
  const trimmedProperty = `strTrim(${categoryProperty})`
  const normalizedProperty = `strToLowerCase(${trimmedProperty})`
  let filter

  const typeMissing = `(${categoryProperty} IS NULL OR ${trimmedProperty}='' OR ${normalizedProperty}='null')`
  // PEMS typed something that is not a type: a status word ("Vacant") or a number ("5425"): counted as not recorded
  const typeNotAType = `(${normalizedProperty} IN ('vacant','alloted','allotted') OR strMatches(${trimmedProperty}, '^[0-9]+$'))`
  if (categoryProperty === LAYOUT_FIELDS.propertyType && className === 'Null') {
    // not recorded: PEMS has no type, or typed something that is not a type. Nothing is read from the category. Parks, schools, utilities and roads are public land, not "not recorded"
    filter = `((${typeMissing} OR ${typeNotAType}) AND counts_as_property = true)`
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
