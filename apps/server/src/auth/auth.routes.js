// /api/auth/*  and the guard that protects every other data route.
import { Router } from 'express'
import { asyncRoute } from '../utils/asyncRoute.js'

export const COOKIE_NAME = 'upavp_session'

export function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const at = part.indexOf('=')
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim()
  }
  return ''
}

// HttpOnly: page scripts cannot read it. SameSite=Lax: other web sites cannot send requests with it.
// No Max-Age: the browser forgets it when closed. COOKIE_SECURE=true must be set as soon as the portal is on HTTPS.
function cookieOptions() {
  // Path: other projects on the same address never receive our cookie.
  return { httpOnly: true, sameSite: 'lax', path: '/AwasVikas/', secure: process.env.COOKIE_SECURE === 'true' }
}

const token = (req) => readCookie(req.headers.cookie, COOKIE_NAME)

export function createAuthRouter(auth, { disabled = false } = {}) {
  const router = Router()
  const devUser = { username: 'developer', fullName: 'Local development', role: 'admin' }
  const currentUser = async (req) => (disabled ? devUser : auth.currentUser(token(req)))

  // A form on another web site cannot send JSON, so requiring it blocks cross-site sign-in/sign-out requests.
  const jsonOnly = (req, res, next) =>
    req.is('application/json') ? next() : res.status(415).json({ error: 'JSON request expected.' })

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  router.post('/login', jsonOnly, asyncRoute(async (req, res) => {
    const { username, password } = req.body || {}
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password ||
        username.length > 64 || password.length > 128) {
      return res.status(400).json({ error: 'Enter your user ID and password.' })
    }
    const result = await auth.login({
      username, password,
      ip: req.get('x-real-ip') || req.socket.remoteAddress,   // set by nginx; the API itself listens on localhost only
      userAgent: String(req.get('user-agent') || '').slice(0, 300),
    })
    if (!result) {
      return res.status(401).json({
        error: 'Invalid user ID or password. After 5 wrong attempts an account is locked for 15 minutes.',
      })
    }
    res.cookie(COOKIE_NAME, result.token, cookieOptions())
    res.json({ user: result.user })
  }))

  router.post('/logout', jsonOnly, asyncRoute(async (req, res) => {
    await auth.logout(token(req))
    res.clearCookie(COOKIE_NAME, cookieOptions())
    res.status(204).end()
  }))

  router.get('/me', asyncRoute(async (req, res) => {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ error: 'Not signed in.' })
    res.json({ user })
  }))

  // asked by nginx before it serves the dashboard, the data API and the map layers
  router.get('/check', asyncRoute(async (req, res) => {
    res.status((await currentUser(req)) ? 204 : 401).end()
  }))

  const requireAuth = asyncRoute(async (req, res, next) => {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ error: 'Please sign in.' })
    req.user = user
    next()
  })

  return { router, requireAuth }
}
