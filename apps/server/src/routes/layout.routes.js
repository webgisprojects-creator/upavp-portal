import { Router } from 'express'
import * as layoutController from '../controllers/layout.controller.js'
import { asyncRoute } from '../utils/asyncRoute.js'

const router = Router()

router.get('/chart-data', asyncRoute(layoutController.chartData))
router.get('/landuse-chart', asyncRoute(layoutController.landuseChart))
router.get('/schemes', asyncRoute(layoutController.schemes))
router.get('/sectors', asyncRoute(layoutController.sectors))
router.get('/plots', asyncRoute(layoutController.plots))
router.get('/status-plots', asyncRoute(layoutController.statusPlots))
router.get('/plot-remark', asyncRoute(layoutController.plotRemark))
router.get('/amenities', asyncRoute(layoutController.amenities))
router.get('/search', asyncRoute(layoutController.search))

export default router
