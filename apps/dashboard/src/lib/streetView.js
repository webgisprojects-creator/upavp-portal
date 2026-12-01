import { toLonLat } from 'ol/proj.js'

// the clicked map point as latitude / longitude (6 decimals = about 10 cm)
export function clickedLocation(coordinate, projection) {
  const [lon, lat] = toLonLat(coordinate, projection)
  return { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) }
}

// Google's documented "Maps URL" for Street View. Whether imagery exists there is only known once Google Maps opens:
// checking it from here would need a Google API key.
export function streetViewUrl({ lat, lon }) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon}`
}

export function mapsUrl({ lat, lon }) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`
}
