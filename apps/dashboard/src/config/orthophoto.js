// The Vrindavan true orthophoto (10 cm), cut into web tiles by geoserver/tools/make_ortho_tiles.py and served by the
// portal server from /var/www/upavp-ortho. It replaces the satellite imagery inside its coverage only; outside, and where
// the view is far away, the normal satellite imagery shows. Values below come from the tiles' ortho.json.
import { PORTAL } from '../lib/paths.js'

export const ORTHOPHOTO = {
  url: `${PORTAL}/ortho/{z}/{x}/{y}.webp`,
  extent: [9010159.3,3092556.5,9013520.1,3097060.7], // EPSG:3857
  minZoom: 13,
  showFromZoom: 16, // zoomed further out the plain satellite image is used: the photo's edge would show as a faint rectangle
  maxZoom: 20, // finest tiles; the map enlarges them when zoomed further
}

// only the two basemaps that show imagery use it
export const showsOrthophoto = (basemap) => basemap === 'satellite' || basemap === 'hybrid'
