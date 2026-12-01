import { Router } from 'express'
import cadastralRoutes from './cadastral.routes.js'
import dssRoutes from './dss.routes.js'
import layoutRoutes from './layout.routes.js'

const router = Router()

router.use('/cadastral', cadastralRoutes)
router.use('/dss', dssRoutes)
router.use('/layout', layoutRoutes)

export default router
