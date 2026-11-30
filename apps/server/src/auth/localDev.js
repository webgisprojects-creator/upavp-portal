// Local development only: what a developer's PC needs because it has no GeoServer of its own.
import { AsyncLocalStorage } from 'node:async_hooks'
import { COOKIE_NAME, readCookie } from './auth.routes.js'

const visitorSession = new AsyncLocalStorage()

// AUTH_DISABLED=true skips sign-in on a developer's PC. It is ignored with the server's own database login,
// so it cannot open up a deployed API.
export const isAuthDisabled = (env = process.env) => env.AUTH_DISABLED === 'true' && env.DB_USER !== 'upavp_geo_api'

// Middleware: remembers the developer's portal session for the duration of this request. Does nothing on a server.
export function rememberPortalSession(enabled) {
  return (req, _res, next) => {
    const value = enabled ? readCookie(req.headers.cookie, COOKIE_NAME) : ''
    if (value) visitorSession.run(`${COOKIE_NAME}=${value}`, next)
    else next()
  }
}

// Headers for a map request. A developer's PC asks the portal's proxy, which only answers signed-in visitors, so the
// developer's own session goes along - over HTTPS only. A server talks to GeoServer directly and never sends it.
export function portalSessionHeaders(url) {
  const cookie = visitorSession.getStore()
  return cookie && new URL(url).protocol === 'https:' ? { cookie } : {}
}
