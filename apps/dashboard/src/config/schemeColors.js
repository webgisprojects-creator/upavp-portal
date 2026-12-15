// One colour per Vrindavan scheme, used by BOTH the map style and the chart, so they cannot disagree.
// The map style is generated from this list:  node geoserver/tools/make_scheme_style.mjs
// `spellings` is how the data writes the scheme; capitals do not matter.
// `key` is the scheme key of lib/vrindavan.js.
export const SCHEME_CLASSES = [
  { key: '1', label: 'Vrindavan Yojana No.-1', color: '#2b83ba', spellings: ['Vrindavan Yojana No.-1'] },
  { key: '2-1', label: 'Vrindavan Yojana No.-2, Part-I', color: '#e8743b', spellings: ['Vrindavan Yojana No.-2, Part-I'] },
  { key: '2-2', label: 'Vrindavan Yojana No.-2, Part-II', color: '#7a5bc7', spellings: ['Vrindavan Yojana No.-2, Part-II'] },
  { key: '3', label: 'Vrindavan Yojana No.-3', color: '#d9b44a', spellings: ['Vrindavan Yojana No.-3'] },
  { key: '4', label: 'Vrindavan Yojana No.-4', color: '#d4457f', spellings: ['Vrindavan Yojana No.-4'] },
]

// plots without a scheme (or with a name not in the list): neutral grey = "not recorded"
export const NO_SCHEME = { label: 'Scheme not recorded', color: '#cfd8dc' }

export function schemeColor(key) {
  return SCHEME_CLASSES.find((item) => item.key === key)?.color ?? NO_SCHEME.color
}
