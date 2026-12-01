// One colour per Vrindavan scheme, used by BOTH the map style and the chart, so they cannot disagree.
// The map style is generated from this list:  node geoserver/tools/make_scheme_style.mjs
// `spellings` lists every way the data has written the scheme (older table and the GIS team's new files); capitals do not matter.
// `key` is the scheme key of lib/vrindavan.js.
export const SCHEME_CLASSES = [
  { key: '1', label: 'Vrindavan Yojana No.-1', color: '#5bc9ee', spellings: ['Vrindavan Yojna 1', 'VRINDAVAN YOJANA NO.-1'] },
  { key: '2-1', label: 'Vrindavan Yojana No.-2, Part-I', color: '#7be61e', spellings: ['Vrindavan Yojna 2- Part 1', 'Vrindavan Yojana No.-2, Part-I'] },
  { key: '2-2', label: 'Vrindavan Yojana No.-2, Part-II', color: '#7a6cf0', spellings: ['Vrindavan Yojna 2- Part 2', 'VRINDAVAN YOJANA NO.-2, PART- II'] },
  { key: '2', label: 'Vrindavan Yojana No.-2 (part not stated)', color: '#e8607a', spellings: ['Vrindavan Yojana No.-2'] },
  { key: '3', label: 'Vrindavan Yojana No.-3', color: '#e6c378', spellings: ['Vrindavan Yojna 3', 'Vrindavan Yojna No.- 3'] },
  { key: '4', label: 'Vrindavan Yojana No.-4', color: '#23c865', spellings: ['Vrindavan Yojna 4', 'Vrindavan Yojna No.-4', 'Vrindavan Yojna No.-4 Sector-20'] },
]

// plots without a scheme (or with a name not in the list): neutral grey = "not recorded"
export const NO_SCHEME = { label: 'No scheme recorded', color: '#d9d9d9' }

export function schemeColor(key) {
  return SCHEME_CLASSES.find((item) => item.key === key)?.color ?? NO_SCHEME.color
}
