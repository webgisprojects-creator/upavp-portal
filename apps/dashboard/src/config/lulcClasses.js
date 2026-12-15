// The land use classes of the other cities (layer lulc_<city>, column `class`): ONE list for the chart and the map style
// (geoserver/styles/lulc/lulc_class_katra.sld is the same colours; see geoserver/tools/make_lulc_style.mjs).
// Green is reserved for parks and green belt (semanticColors.js): farmland is straw, not green; only `vegetation` is green.
// Keys are lower case.
import { FOREST_GREEN } from './semanticColors.js'

export const LULC_CLASS_COLORS = {
  agriculture: '#d9c56b',
  agricultural: '#d9c56b',
  'agriculture land': '#d9c56b',
  'agricultural land': '#d9c56b',
  'atl campus': '#1e6fb8',
  'built-up': '#8b7bd8',
  'built up': '#8b7bd8',
  commercial: '#2f5fc4',
  educational: '#d9483b',
  industrial: '#8450ab',
  'industrial area': '#8450ab',
  mandi: '#c2185b',
  others: '#9e9e9e',
  pond: '#40c7de',
  'power house': '#a97c52',
  'primary school, khadra': '#ec776d',
  'public and semi public': '#f08a24',
  'public utilities': '#8d6b4c',
  religious: '#b5655c',
  residential: '#f2c200',
  road: '#b9b2ad',
  'solid waste management': '#5d4037',
  'state gov. property': '#7b1f4b',
  'state government. property': '#c06bb0',
  street: '#d879a9',
  'vacant land': '#efe7c8',
  vegetation: FOREST_GREEN,
  wastelands: '#a1887f',
  'water bodies': '#4fb0de',
  waterlogged: '#3f6fd0',
  wetland: '#8ec9e8',
  canal: '#1b8ec2',
  'layout/plotted': '#e57373',
  'over head tank': '#26a0bf',
}
// a class that is not in the list (never green): greys and violets that nothing above uses
export const LULC_FALLBACK_COLORS = ['#5c6bc0', '#8d6e63', '#78909c', '#ab47bc', '#ff7043', '#bcaaa4']
