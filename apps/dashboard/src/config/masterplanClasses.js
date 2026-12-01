// The Masterplan 2031 land-use classes: ONE list for both the map style and the on-screen legend, so they cannot disagree.
// The style file is generated from this list:  node geoserver/tools/make_masterplan_style.mjs
// Colours follow the usual Indian land-use convention (residential yellow, commercial blue, industrial violet,
// public red, green areas green, transport grey, water light blue). Solid fills only: patterns turn into noise on a web map.
//
// Each entry: [value in the table column `type`, colour, name shown to people (optional)]
export const MASTERPLAN_STYLE = 'Planning:masterplan2031_lucknow_v2'

export const MASTERPLAN_GROUPS = [
  { id: 'residential', label: 'Residential', classes: [
    ['Residential', '#ffe45c'], ['Rural Abadi', '#e9b55b', 'Rural abadi'], ['Built up Area', '#f4cd57', 'Built-up area'],
  ] },
  { id: 'mixed', label: 'Mixed use', classes: [
    ['Mixed land use 1', '#f59e42'], ['Mixed land use 2', '#f8bd7d'],
  ] },
  { id: 'commercial', label: 'Commercial', classes: [
    ['Central Business District', '#2f5fc4', 'Central business district'], ['City center', '#4a78d1', 'City centre'],
    ['Suburb City Center', '#6f97de', 'Suburban city centre'], ['Wholesale Center', '#93b2e8', 'Wholesale centre'],
    ['Storage / Godown / Warehousing', '#7f8fc9', 'Storage and warehousing'],
    ['Vehicle Sale-Purchase Shop / Workshop / Accessory Center', '#b7caf0', 'Vehicle sales and workshops'],
  ] },
  { id: 'industrial', label: 'Industrial', classes: [
    ['Large scale industries', '#8450ab', 'Large industry'], ['Small scale industries', '#b283cf', 'Small industry'],
    ['I.T. park', '#9d6cc2', 'IT park'], ['Dairy', '#cfb3e2'], ['Cattle colony', '#d9c3e8'], ['Slaughter house', '#a98bbd'],
  ] },
  { id: 'public', label: 'Public and semi-public', classes: [
    ['Offices', '#d9483b'], ['Hospital', '#b92b2b'], ['General educational institutions', '#ec776d', 'Schools and colleges'],
    ['Technical educational institutions', '#f29a92', 'Technical institutes'],
    ['Proposed social/cultural/research institutions and services', '#f6bbb6', 'Proposed social and research institutions'],
    ['Places of historical and cultural importance', '#b5655c', 'Heritage and cultural places'], ['Temple', '#c87d74'],
    ['Cremation grounds / Burial ground', '#a98a87', 'Cremation and burial ground'], ['Prohibited area', '#8f4d47'],
  ] },
  { id: 'green', label: 'Parks and green areas', classes: [
    ['Park and open spaces', '#74cf5c', 'Parks and open spaces'], ['Botanical garden / Park', '#5cbc49', 'Botanical garden'],
    ['Regional park and sport complex', '#43a83c', 'Regional park and sports'],
    ['Exhibition/Fair and rally ground', '#97da84', 'Exhibition and rally ground'], ['Zoo/Museum', '#86cf93', 'Zoo and museum'],
    ['Green belt', '#2e9a4a'], ['Orchard / Garden', '#acd86f', 'Orchard and garden'],
    ['Forest', '#1d7434'], ['Environmental Park / Forest', '#3c8f50', 'Environmental park and forest'],
  ] },
  { id: 'agriculture', label: 'Agriculture', classes: [['Agricultural Area', '#e6f2c6', 'Agricultural land']] },
  { id: 'water', label: 'Water', classes: [
    ['River / Nala / Reservoir', '#79c8ec', 'River, nala and reservoir'], ['Water body', '#4fb0de'], ['Dam', '#98d6ef'],
  ] },
  { id: 'utility', label: 'Utilities', classes: [
    ['Power station', '#c89a6b'], ['Sewerage / S.T.P.', '#a97c52', 'Sewage treatment'],
    ['Solid Waste Disposal Center', '#8d6b4c', 'Solid waste site'], ['Radio station/Doordarshan', '#d5b48e', 'Radio and TV station'],
  ] },
  // Drawn last (on top). Road and railway data are expected as separate files later: they then become their own layers.
  { id: 'transport', label: 'Transport', classes: [
    ['Road Buffer', '#a7adb3', 'Road and road buffer'], ['RL', '#565b61', 'RL (as recorded)'], ['Railway station', '#6f757c'],
    ['Transport Nagar', '#8e949a'], ['Bus terminal', '#7f858c'], ['Truck terminal', '#6a7078'], ['Parkings', '#c3c7cb', 'Parking'],
    ['Airstrip', '#b4b9be'], ['Highway Facility Zone', '#c5a688', 'Highway facility zone'],
  ] },
  { id: 'other', label: 'Not defined', classes: [['Undefined area', '#d6d6d6'], ['NIL', '#bdbdbd', 'Not recorded (NIL)']] },
]

const NAMES = new Map(MASTERPLAN_GROUPS.flatMap((group) =>
  group.classes.map(([value, , name]) => [value, { name: name ?? value, group: group.label }])))

export function masterplanClass(value) {
  return NAMES.get(value) ?? { name: value || 'Not recorded', group: '' }
}
