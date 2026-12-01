// The Vrindavan line and area symbols: ONE list for the map styles (geoserver/tools/make_overlay_styles.mjs) and the
// on-screen legend. Every boundary differs in colour AND in pattern or width; the colours also stay apart for
// colour-blind readers. `casing` is the edge drawn under the line (dark under light colours, white under dark ones).
export const OVERLAY_SYMBOLS = {
  'vrindavan-scheme-boundary': { label: 'Scheme boundary', color: '#7b1fa2', casing: '#ffffff', width: 4, dash: '' },
  'dhara-32': { label: 'Dhara 32', color: '#d7191c', casing: '#ffffff', width: 2.6, dash: '' },
  'dhara-28': { label: 'Dhara 28', color: '#ffd600', casing: '#3a2f00', width: 2.6, dash: '12 6' },
  'vrindavan-village-boundary': { label: 'Village boundary', color: '#00e5c0', casing: '#063b34', width: 2.4, dash: '12 4 2 4' },
  'vrindavan-sector-boundary': { label: 'Sector boundary', color: '#111111', casing: '#ffffff', width: 1.6, dash: '5 4' },
  'vrindavan-village-cadastral': { label: 'Cadastral (gata), zoom in', color: '#546e7a', casing: '', width: 1, dash: '' },
  'vrindavan-roads': { label: 'Road, centre line', area: '#f1f3f4', color: '#e8710a', casing: '#80868b', width: 1.2, dash: '8 3 2 3' },
  'vrindavan-railway': { label: 'Railway line', area: '#4d4d4d', color: '#ffffff', casing: '#111111', width: 2.4, dash: '2 5' },
}
