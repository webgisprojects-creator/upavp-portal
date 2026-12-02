import {
  checkDatabaseConnection,
  getLayoutChartData,
  getLanduseChartData,
  getLayoutPlots,
  getLayoutSchemes,
  getLayoutSectors,
  searchLayout,
} from '../services/layout.service.js'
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
