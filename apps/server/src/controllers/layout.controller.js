import {
  checkDatabaseConnection,
  getLayoutChartData,
  getLanduseChartData,
  getLayoutPlots,
  getLayoutSchemes,
  getLayoutSectors,
  searchLayout,
} from '../services/layout.service.js'
import { getStatusPlots, getPlotRemark, getAmenities } from '../services/layout.service.js'
import { createError } from '../utils/error.js'
import { requiredQuery } from '../utils/request.js'

// Checks what the real features need, so a missing database permission fails the deployment instead of the users.
export function health(authRepository) {
  return async (_req, res) => {
    await checkDatabaseConnection()
    await authRepository?.checkAccess()
    res.json({ status: 'ok', database: 'connected' })
  }
}

export async function schemes(_req, res) {
  res.json({ items: await getLayoutSchemes() })
}

export async function sectors(req, res) {
  const scheme = requiredQuery(req, 'scheme')
  res.json({ items: await getLayoutSectors(scheme) })
}

export async function plots(req, res) {
  const scheme = requiredQuery(req, 'scheme')
  const sector = requiredQuery(req, 'sector')
  res.json({ items: await getLayoutPlots(scheme, sector) })
}

export async function search(req, res) {
  const scheme = requiredQuery(req, 'scheme')
  const sector = requiredQuery(req, 'sector')
  const plot = requiredQuery(req, 'plot')
  res.json(await searchLayout(scheme, sector, plot))
}
export async function landuseChart(_req, res) {
  res.json({ items: await getLanduseChartData() })
}
export async function chartData(_req, res) {
  res.json({ items: await getLayoutChartData() })
}

// The shapes of the plots of one status (or of all), exact, for the map: GET /api/layout/status-plots?status=Alloted&schemes=["A"]&sectors=["Sector 5"]&roadWidth=9..12
const listParam = (value, name) => {
  if (value == null || value === '') return null
  try {
    const list = JSON.parse(value)
    if (Array.isArray(list) && list.length <= 200 && list.every((item) => typeof item === 'string' && item.length <= 300)) return list
  } catch { /* falls to the error below */ }
  throw createError(`Query parameter "${name}" must be a JSON list of texts.`, 400)
}

// GET /api/layout/amenities -> GeoJSON points: category, name, address, phone, source (DB or OSM)
export async function amenities(_req, res) {
  res.json(await getAmenities())
}

// GET /api/layout/plot-remark?gid=123 -> { remark: { code, label, text, points } | null }
export async function plotRemark(req, res) {
  res.json({ remark: await getPlotRemark(req.query.gid) })
}

export async function statusPlots(req, res) {
  const text = (key) => (typeof req.query[key] === 'string' ? req.query[key].trim() : '')
  const body = await getStatusPlots({
    status: text('status'),
    schemes: listParam(req.query.schemes, 'schemes'),
    unspecifiedScheme: text('unspecifiedScheme') === 'true',
    sectors: listParam(req.query.sectors, 'sectors'),
    roadWidth: text('roadWidth'),
  })
  res.type('application/json').send(body)
}
