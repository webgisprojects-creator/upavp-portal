import 'dotenv/config'
import express from 'express'
import { createAuthRepository } from './auth/auth.repository.js'
import { createAuthRouter } from './auth/auth.routes.js'
import { createAuthService } from './auth/auth.service.js'
import { pool } from './config/db.js'
import * as layoutController from './controllers/layout.controller.js'
import apiRoutes from './routes/index.js'
import { asyncRoute } from './utils/asyncRoute.js'
import { errorHandler } from './middleware/errorHandler.js'

// AUTH_DISABLED=true is for local development of the search/chart features only (the developer database login cannot read
// the sign-in tables). It is ignored when the server's own database login is used, so it cannot open up a deployed API.
const authDisabled = process.env.AUTH_DISABLED === 'true' && process.env.DB_USER !== 'upavp_geo_api'
if (authDisabled) console.warn('WARNING: sign-in is DISABLED (AUTH_DISABLED=true) - local development only')

const authRepository = createAuthRepository(pool)
const auth = createAuthRouter(createAuthService(authRepository), { disabled: authDisabled })

const app = express()

app.disable('x-powered-by')
app.use(express.json({ limit: '4kb' }))

// open: health (used by the deploy checks) and sign-in. Everything after requireAuth needs a signed-in user.
app.get('/api/health', asyncRoute(layoutController.health(authDisabled ? null : authRepository)))
app.use('/api/auth', auth.router)
app.use('/api', auth.requireAuth, apiRoutes)
app.use(errorHandler)

export default app
