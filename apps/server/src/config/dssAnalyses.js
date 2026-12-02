const reportColumns = [
  { key: 'sourceValues.gid', label: 'gid' },
  { key: 'sourceValues.plot_no_', label: 'plot_no_' },
  { key: 'sourceValues.scheme', label: 'scheme' },
  { key: 'sourceValues.sector', label: 'sector' },
  { key: 'sourceValues.property_n', label: 'property_n' },
  { key: 'sourceValues.uniqueprop', label: 'uniqueprop' },
  { key: 'sourceValues.enclavena', label: 'enclavena' },
  { key: 'sourceValues.enclavenam', label: 'enclavenam' },
  { key: 'sourceValues.category', label: 'category' },
  { key: 'sourceValues.category_1', label: 'category_1' },
  { key: 'sourceValues.landusenam', label: 'landusenam' },
  { key: 'sourceValues.property_t', label: 'property_t' },
  { key: 'sourceValues.propertyt', label: 'propertyt' },
  { key: 'sourceValues.propertyco', label: 'propertyco' },
  { key: 'sourceValues.paidamount', label: 'paidamount' },
  { key: 'paidPercentage', label: 'paidPercentage' },
  { key: 'remainingAmount', label: 'remainingAmount' },
  { key: 'remainingPercentage', label: 'remainingPercentage' },
  { key: 'sourceValues.status', label: 'status' },
  { key: 'sourceValues.area', label: 'area' },
  { key: 'sourceValues.area_sq_m', label: 'area_sq_m' },
  { key: 'sourceValues.plot_area_m2', label: 'plot_area_m2' },
  { key: 'sourceValues.main_road_width_m', label: 'main_road_width_m' },
]

const sourceValueFilters = [
  'sourceCategory',
  'sourceCategory1',
  'sourceLandUse',
  'sourcePropertyT',
  'sourcePropertyCo',
  'sourceHousingSegment',
  'sourceRoadWidth',
]
const paymentFilters = [
  'paymentStatus',
  'paymentRangeBy',
  'paymentRangeMin',
  'paymentRangeMax',
]
const commonFilters = [
  'scheme',
  'sector',
  'administrativeStatus',
  'sourceAreaSqM',
  ...sourceValueFilters,
  ...paymentFilters,
  'propertyForm',
]

// Questions about where plots lie and how they are used (spatial planning): same shape as the analyses above, one condition each.
// Road width is the widest road within 6 m of the plot (db/road-access.sql); plot area is measured from the plot's shape.
const wideRoadNote = 'Road width is the widest road within 6 m of the plot, taken from the roads layer; the layout records no main access road for almost every plot.'
function planningAnalysis({ id, label, description, condition, colorBy = 'administrativeStatus', chartGroups = ['administrativeStatus', 'sector'], limitations = [] }) {
  return {
    id,
    label,
    description,
    dataSource: 'Configured PostGIS layout table and roads layer',
    level: 'parcel',
    classificationCondition: { allOf: [propertiesOnly, condition] },
    mappingMode: 'direct-parcel',
    mapVisualizationType: 'categorized-polygon-overlay',
    mapColorBy: colorBy,
    mapLegendField: colorBy,
    chartGroups,
    chartTypes: { administrativeStatus: 'donut', sector: 'bar', mainCategory: 'bar', propertyForm: 'bar' },
    kpiCalculations: ['spatialFeatureCount', 'administrativeStatusCounts', 'sourceAreaRecordCount', 'classificationReviewCount'],
    availableFilters: commonFilters.concat(['classificationStatus']),
    reportColumns,
    limitations: [...limitations, 'Public land (parks, schools, roads, utilities) is not counted as property.', 'Counts represent layout records, not individual houses or flats.'],
  }
}
// parks, schools, roads and other public land are drawn on the map but are not properties: left out of every planning question
const propertiesOnly = { path: 'raw.counts_as_property', operator: 'equals', value: 'true' }
const category = (value) => ({ path: 'classification.mainCategory.key', operator: 'equals', value })
const roadAtLeast = (metres) => ({ path: 'raw.main_road_width_m', operator: 'gte', value: metres })

const PLANNING_ANALYSES = [
  planningAnalysis({
    id: 'commercial-wide-roads',
    label: 'Commercial plots on wide roads (18 m or more)',
    description: 'Commercial plots whose main road is 18 m or wider.',
    condition: { allOf: [category('commercial'), roadAtLeast(18)] },
    limitations: [wideRoadNote, 'Only plots explicitly identified as commercial are included.'],
  }),
  planningAnalysis({
    id: 'large-plots-wide-roads',
    label: 'Large plots on wide roads (over 500 m², 18 m road)',
    description: 'Plots larger than 500 m² whose main road is 18 m or wider, of any use.',
    condition: { allOf: [{ path: 'raw.plot_area_m2', operator: 'gt', value: 500 }, roadAtLeast(18)] },
    colorBy: 'mainCategory',
    chartGroups: ['mainCategory', 'administrativeStatus', 'sector'],
    limitations: [wideRoadNote, 'Area is measured from the plot shape, not the area typed into PEMS.'],
  }),
  planningAnalysis({
    id: 'group-housing-wide-roads',
    label: 'Group housing plots on wide roads (24 m or more)',
    description: 'Group housing plots whose main road is 24 m or wider.',
    condition: { allOf: [category('group-housing'), roadAtLeast(24)] },
    limitations: [wideRoadNote],
  }),
  planningAnalysis({
    id: 'allotted-by-sector',
    label: 'Allotted properties by sector',
    description: 'Plots with the administrative status Allotted, counted sector by sector.',
    condition: { path: 'classification.administrativeStatus.key', operator: 'equals', value: 'allotted' },
    chartGroups: ['sector', 'mainCategory'],
    limitations: ['A blank status is not counted as allotted.'],
  }),
]

export const DSS_ANALYSES = Object.freeze([
  {
    id: 'layout-parcels',
    label: 'All layout parcels',
    description: 'UPAVP layout records; administrative and physical status remain separate.',
    dataSource: 'Configured PostGIS layout table',
    level: 'parcel',
    classificationCondition: { operator: 'all' },
    mappingMode: 'direct-parcel',
    mapVisualizationType: 'categorized-polygon-overlay',
    mapColorBy: 'mainCategory',
    mapLegendField: 'mainCategory',
    chartGroups: ['mainCategory', 'administrativeStatus', 'sector'],
    chartTypes: { mainCategory: 'bar', administrativeStatus: 'donut', sector: 'bar' },
    kpiCalculations: ['spatialFeatureCount', 'administrativeStatusCounts', 'sourceAreaRecordCount', 'classificationReviewCount'],
    availableFilters: commonFilters.concat(['mainCategory', 'classificationStatus']),
    reportColumns,
    limitations: [
      'Counts represent UPAVP layout records, not registered PEMS units.',
      'Physical status is Unknown because no verified survey or construction-status source is linked.',
      'Records with conflicting source classifications are not forced into Residential or Commercial.',
    ],
  },
  {
    id: 'administrative-vacant',
    label: 'Administrative vacant parcels',
    description: 'Parcels whose published administrative status is explicitly Vacant.',
    dataSource: 'Configured PostGIS layout table',
    level: 'parcel',
    classificationCondition: {
      path: 'classification.administrativeStatus.key',
      operator: 'equals',
      value: 'vacant',
    },
    mappingMode: 'direct-parcel',
    mapVisualizationType: 'categorized-polygon-overlay',
    mapColorBy: 'administrativeStatus',
    mapLegendField: 'administrativeStatus',
    chartGroups: ['sector'],
    chartTypes: { sector: 'bar' },
    kpiCalculations: ['spatialFeatureCount', 'sourceAreaRecordCount', 'classificationReviewCount'],
    availableFilters: ['scheme', 'sector', 'sourceAreaSqM', ...sourceValueFilters, ...paymentFilters, 'classificationStatus'],
    reportColumns,
    limitations: [
      'Vacant means administrative status only; it does not mean physically empty.',
      'A blank status is Unknown and is not included in this analysis.',
    ],
  },
  {
    id: 'residential-parcels',
    label: 'Residential parcels',
    description: 'Parcels supported by residential classification evidence without a source conflict.',
    dataSource: 'Configured PostGIS layout table',
    level: 'parcel',
    classificationCondition: {
      allOf: [
        { path: 'classification.mainCategory.key', operator: 'equals', value: 'residential' },
        { path: 'classification.classificationStatus', operator: 'equals', value: 'classified' },
      ],
    },
    mappingMode: 'direct-parcel',
    mapVisualizationType: 'categorized-polygon-overlay',
    mapColorBy: 'mainCategory',
    mapLegendField: 'mainCategory',
    chartGroups: ['administrativeStatus', 'sector', 'propertyForm'],
    chartTypes: { administrativeStatus: 'donut', sector: 'bar', propertyForm: 'bar' },
    kpiCalculations: ['spatialFeatureCount', 'administrativeStatusCounts', 'sourceAreaRecordCount', 'classificationReviewCount'],
    availableFilters: commonFilters.concat(['classificationStatus']),
    reportColumns,
    limitations: [
      'Records with conflicting property_t and propertyt values are not counted as Residential.',
      'Counts represent layout records, not individual houses or flats.',
    ],
  },
  {
    id: 'commercial-parcels',
    label: 'Explicitly commercial parcels',
    description: 'Parcels identified as commercial by explicit category text such as Commercial Plot or Shop.',
    dataSource: 'Configured PostGIS layout table',
    level: 'parcel',
    classificationCondition: {
      allOf: [
        { path: 'classification.mainCategory.key', operator: 'equals', value: 'commercial' },
        { path: 'classification.classificationStatus', operator: 'equals', value: 'classified' },
      ],
    },
    mappingMode: 'direct-parcel',
    mapVisualizationType: 'categorized-polygon-overlay',
    mapColorBy: 'mainCategory',
    mapLegendField: 'mainCategory',
    chartGroups: ['administrativeStatus', 'sector', 'propertyForm'],
    chartTypes: { administrativeStatus: 'donut', sector: 'bar', propertyForm: 'bar' },
    kpiCalculations: ['spatialFeatureCount', 'administrativeStatusCounts', 'sourceAreaRecordCount', 'classificationReviewCount'],
    availableFilters: commonFilters.concat(['classificationStatus']),
    reportColumns,
    limitations: [
      'Non Residential alone is not treated as Commercial.',
      'Records with conflicting source classifications are held for review.',
    ],
  },
  {
    id: 'non-residential-unclassified',
    label: 'Non-residential, category unresolved',
    description: 'Non-residential property-type records without evidence sufficient to identify a specific use.',
    dataSource: 'Configured PostGIS layout table',
    level: 'parcel',
    classificationCondition: {
      path: 'classification.mainCategory.key',
      operator: 'equals',
      value: 'non-residential-untyped',
    },
    mappingMode: 'direct-parcel',
    mapVisualizationType: 'categorized-polygon-overlay',
    mapColorBy: 'mainCategory',
    mapLegendField: 'mainCategory',
    chartGroups: ['administrativeStatus', 'sector'],
    chartTypes: { administrativeStatus: 'donut', sector: 'bar' },
    kpiCalculations: ['spatialFeatureCount', 'administrativeStatusCounts', 'sourceAreaRecordCount'],
    availableFilters: ['scheme', 'sector', 'administrativeStatus', 'sourceAreaSqM', ...sourceValueFilters, ...paymentFilters, 'classificationStatus'],
    reportColumns,
    limitations: [
      'Non Residential is not a synonym for Commercial.',
      'Properties with an explicit use or conflicting property type are excluded.',
    ],
  },
  {
    id: 'group-housing-allotment',
    label: 'Group Housing Allotment Analysis',
    description: 'UPAVP layout records identified by Group Housing category values and grouped by administrative status.',
    dataSource: 'Configured PostGIS layout table',
    level: 'parcel',
    classificationCondition: {
      path: 'classification.mainCategory.key',
      operator: 'equals',
      value: 'group-housing',
    },
    mappingMode: 'direct-parcel',
    mapVisualizationType: 'categorized-polygon-overlay',
    mapColorBy: 'administrativeStatus',
    mapLegendField: 'administrativeStatus',
    chartGroups: ['administrativeStatus', 'sector', 'propertyForm'],
    chartTypes: { administrativeStatus: 'donut', sector: 'bar', propertyForm: 'bar' },
    kpiCalculations: ['spatialFeatureCount', 'administrativeStatusCounts', 'sourceAreaRecordCount', 'classificationReviewCount'],
    availableFilters: commonFilters.concat(['classificationStatus']),
    reportColumns,
    limitations: [
      'Each feature is a Group Housing land parcel; no flats, towers, BHK counts or project totals are inferred.',
      'PEMS unit records are not joined because a verified project-to-parcel relationship is unavailable.',
      'Allotted and Vacant are administrative statuses; physical status remains Unknown.',
      'Conflicting property_t and propertyt values are retained and flagged for review.',
    ],
  },
  ...PLANNING_ANALYSES,
])

export const DEFAULT_DSS_ANALYSIS_ID = 'layout-parcels'

export function getDssAnalysis(analysisId) {
  return DSS_ANALYSES.find((analysis) => analysis.id === analysisId) ?? null
}

export function getPublicDssAnalyses() {
  return DSS_ANALYSES.map(({
    id,
    label,
    description,
    dataSource,
    level,
    classificationCondition,
    mappingMode,
    mapVisualizationType,
    mapColorBy,
    mapLegendField,
    chartGroups,
    chartTypes,
    kpiCalculations,
    availableFilters,
    reportColumns: columns,
    limitations,
  }) => ({
    id,
    label,
    description,
    dataSource,
    level,
    classificationCondition,
    mappingMode,
    mapVisualizationType,
    mapColorBy,
    mapLegendField,
    chartGroups,
    chartTypes,
    kpiCalculations,
    availableFilters,
    reportColumns: columns,
    limitations,
  }))
}
