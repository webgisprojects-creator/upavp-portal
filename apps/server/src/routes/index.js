import { Router } from 'express'
import cadastralRoutes from './cadastral.routes.js'
import layoutRoutes from './layout.routes.js'

const router = Router()

router.use('/cadastral', cadastralRoutes)
router.use('/layout', layoutRoutes)

export default router
