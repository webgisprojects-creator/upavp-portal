// One outline colour per village of the scheme, used by the village cadastral on the map (geoserver/tools/make_cadastral_styles.mjs)
// and by its legend. Muted mid tones, different in hue from the boundary lines (purple scheme, black and dark red Dhara, teal village,
// black sector), so a parcel line is never mistaken for a boundary. A new village adds a line here.
export const VILLAGE_COLORS = [
  { village: 'Barauli Khalilabad', color: '#3b82c4' },
  { village: 'Haiwatmau Mawaiya', color: '#a0522d' },
  { village: 'Kalli Paschim', color: '#8e6bbf' },
  { village: 'Kharika', color: '#d98a1c' },
  { village: 'Uthrethiya', color: '#c2548f' },
  { village: 'Birura', color: '#5d6d7e' },
  { village: 'Shakurpur', color: '#00acc1' },
]

// how the land stands in the acquisition: the tint of the cadastral fill (same colours as the Dhara lines)
export const NOTIFICATION_TINTS = [
  { value: 'Dhara 32', label: 'Dhara 32: land finally declared', color: '#212121' },
  { value: 'Dhara 28 only', label: 'Dhara 28 only: preliminary notification', color: '#b71c1c' },
]
