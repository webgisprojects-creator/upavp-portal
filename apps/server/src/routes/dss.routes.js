import { Router } from 'express'
import * as dssController from '../controllers/dss.controller.js'
import { asyncRoute } from '../utils/asyncRoute.js'

const router = Router()

router.get('/analyses', asyncRoute(dssController.analyses))
router.post('/filter-options', asyncRoute(dssController.filterOptions))
router.post('/export', asyncRoute(dssController.exportRecords))
router.post('/query', asyncRoute(dssController.query))
router.post('/map-features', asyncRoute(dssController.mapFeatures))
router.post('/feature-details', asyncRoute(dssController.featureDetails))

export default router
