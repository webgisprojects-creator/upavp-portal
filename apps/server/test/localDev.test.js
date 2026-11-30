import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAuthDisabled, portalSessionHeaders, rememberPortalSession } from '../src/auth/localDev.js'

const during = (enabled, cookie, url) => new Promise((resolve) => {
  rememberPortalSession(enabled)({ headers: { cookie } }, {}, () => resolve(portalSessionHeaders(url)))
})
const portal = 'https://portal.example/AwasVikas/geoserver/wfs'

test('a developer session is passed to the portal over HTTPS, and only our cookie', async () => {
  assert.deepEqual(await during(true, 'other=1; upavp_session=abc; x=2', portal), { cookie: 'upavp_session=abc' })
})

test('nothing is passed on a server, over plain HTTP, without a session, or outside a request', async () => {
  assert.deepEqual(await during(false, 'upavp_session=abc', portal), {})
  assert.deepEqual(await during(true, 'upavp_session=abc', 'http://geoserver.internal/wfs'), {})
  assert.deepEqual(await during(true, 'other=1', portal), {})
  assert.deepEqual(portalSessionHeaders(portal), {})
})

test('sign-in cannot be switched off with the server database login', () => {
  assert.equal(isAuthDisabled({ AUTH_DISABLED: 'true', DB_USER: 'upavp_geo_dev' }), true)
  assert.equal(isAuthDisabled({ AUTH_DISABLED: 'true', DB_USER: 'upavp_geo_api' }), false)
  assert.equal(isAuthDisabled({ DB_USER: 'upavp_geo_dev' }), false)
})
