// Sign-in rules and routes, tested against an in-memory stand-in for the database.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import express from 'express'
import { createAuthRouter, readCookie } from '../src/auth/auth.routes.js'
import { createAuthService, MAX_ATTEMPTS } from '../src/auth/auth.service.js'
import { hashPassword, verifyPassword } from '../src/auth/password.js'

const PASSWORD = 'correct horse battery'
const storedHash = await hashPassword(PASSWORD)

function fakeRepository({ active = true } = {}) {
  const user = { user_id: '1', username: 'officer', full_name: 'Test Officer', role: 'officer', password_hash: storedHash, is_active: active, locked: false }
  const sessions = new Map()
  const events = []
  let failures = 0
  return {
    sessions, events, user,
    findUser: async (name) => (name === user.username ? { ...user } : null),
    recordFailure: async (_id, max) => { failures += 1; if (failures >= max) user.locked = true },
    recordSuccess: async () => { failures = 0 },
    logAttempt: async (name, success) => { events.push({ name, success }) },
    createSession: async ({ tokenHash }) => { sessions.set(tokenHash.toString('hex'), true) },
    touchSession: async (hash) => (sessions.has(hash.toString('hex')) ? user : null),
    deleteSession: async (hash) => { sessions.delete(hash.toString('hex')) },
  }
}

async function startApp(repository, options) {
  const app = express()
  app.use(express.json())
  const { router, requireAuth } = createAuthRouter(createAuthService(repository), options)
  app.use('/api/auth', router)
  app.get('/api/data', requireAuth, (req, res) => res.json({ user: req.user.username }))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const post = (path, body, headers = {}) =>
    fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
  return { base, post, close: () => server.close() }
}

test('a password hash verifies only the same password and does not contain it', async () => {
  assert.equal(await verifyPassword(PASSWORD, storedHash), true)
  assert.equal(await verifyPassword('wrong', storedHash), false)
  assert.equal(await verifyPassword(PASSWORD, 'plain-text'), false)
  assert.ok(!storedHash.includes(PASSWORD))
  assert.notEqual(await hashPassword(PASSWORD), storedHash) // new salt every time
})

test('sign in, use a protected route, sign out', async () => {
  const repository = fakeRepository()
  const app = await startApp(repository)
  try {
    assert.equal((await fetch(`${app.base}/api/data`)).status, 401)

    const login = await app.post('/api/auth/login', { username: ' Officer ', password: PASSWORD })
    assert.equal(login.status, 200)
    assert.deepEqual((await login.json()).user, { username: 'officer', fullName: 'Test Officer', role: 'officer' })
    const setCookie = login.headers.get('set-cookie')
    assert.match(setCookie, /HttpOnly/)
    assert.match(setCookie, /SameSite=Lax/)
    const cookie = setCookie.split(';')[0]
    assert.ok(!repository.sessions.has(readCookie(cookie, 'upavp_session')), 'the cookie value itself is not stored')

    assert.equal((await fetch(`${app.base}/api/data`, { headers: { cookie } })).status, 200)
    assert.equal((await fetch(`${app.base}/api/auth/check`, { headers: { cookie } })).status, 204)

    assert.equal((await app.post('/api/auth/logout', {}, { cookie })).status, 204)
    assert.equal((await fetch(`${app.base}/api/data`, { headers: { cookie } })).status, 401, 'old cookie is dead')
    assert.equal((await fetch(`${app.base}/api/auth/check`, { headers: { cookie } })).status, 401)
  } finally { app.close() }
})

test('wrong password, unknown user and disabled user get the same answer and no cookie', async () => {
  for (const [repository, body] of [
    [fakeRepository(), { username: 'officer', password: 'nope' }],
    [fakeRepository(), { username: 'nobody', password: PASSWORD }],
    [fakeRepository({ active: false }), { username: 'officer', password: PASSWORD }],
  ]) {
    const app = await startApp(repository)
    try {
      const response = await app.post('/api/auth/login', body)
      assert.equal(response.status, 401)
      assert.equal(response.headers.get('set-cookie'), null)
      assert.match((await response.json()).error, /^Invalid user ID or password/)
      assert.equal(repository.events.at(-1).success, false)
    } finally { app.close() }
  }
})

test('the account locks after repeated wrong passwords, even for the right one', async () => {
  const app = await startApp(fakeRepository())
  try {
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) await app.post('/api/auth/login', { username: 'officer', password: 'nope' })
    assert.equal((await app.post('/api/auth/login', { username: 'officer', password: PASSWORD })).status, 401)
  } finally { app.close() }
})

test('only well-formed JSON requests are accepted', async () => {
  const app = await startApp(fakeRepository())
  try {
    const form = await fetch(`${app.base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'username=officer&password=x',
    })
    assert.equal(form.status, 415)
    assert.equal((await app.post('/api/auth/login', { username: ['officer'], password: PASSWORD })).status, 400)
    assert.equal((await app.post('/api/auth/login', { username: 'officer', password: 'x'.repeat(200) })).status, 400)
  } finally { app.close() }
})

test('local development can switch sign-in off explicitly', async () => {
  const app = await startApp(fakeRepository(), { disabled: true })
  try { assert.equal((await fetch(`${app.base}/api/data`)).status, 200) } finally { app.close() }
})
