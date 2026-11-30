// Sign-in rules: password check, account lock after repeated mistakes, and server-side sessions.
import { createHash, randomBytes } from 'node:crypto'
import { hashPassword, verifyPassword } from './password.js'

export const MAX_ATTEMPTS = 5
export const LOCK_MINUTES = 15
export const SESSION_MAX_HOURS = 10    // signed out after this long, even when active (one working day)
export const SESSION_IDLE_MINUTES = 120
const CACHE_MS = 30_000                // every map tile asks "is this visitor signed in?" - do not ask the database each time
const CACHE_LIMIT = 5000

const sha256 = (token) => createHash('sha256').update(token).digest()
const publicUser = (user) => ({ username: user.username, fullName: user.full_name, role: user.role })

export function createAuthService(repository, { now = Date.now } = {}) {
  const cache = new Map() // token hash (hex) -> { user, until }
  // Unknown user names are checked against a dummy hash, so they take as long as real ones (names cannot be discovered by timing).
  const dummyHash = hashPassword(randomBytes(16).toString('hex'))

  return {
    // -> { token, user } or null. The caller shows one message for every kind of failure.
    async login({ username, password, ip, userAgent }) {
      const name = String(username).trim().toLowerCase()
      const user = await repository.findUser(name)
      const correct = await verifyPassword(password, user ? user.password_hash : await dummyHash)
      const allowed = Boolean(user && user.is_active && !user.locked && correct)
      await repository.logAttempt(name.slice(0, 64), allowed, ip)
      if (!allowed) {
        if (user && !user.locked && !correct) await repository.recordFailure(user.user_id, MAX_ATTEMPTS, LOCK_MINUTES)
        return null
      }
      await repository.recordSuccess(user.user_id)
      const token = randomBytes(32).toString('base64url') // a new token at every sign-in
      await repository.createSession({
        tokenHash: sha256(token), userId: user.user_id, maxHours: SESSION_MAX_HOURS, ip, userAgent,
      })
      return { token, user: publicUser(user) }
    },

    async currentUser(token) {
      if (!token) return null
      const hash = sha256(token)
      const key = hash.toString('hex')
      const hit = cache.get(key)
      if (hit && hit.until > now()) return hit.user
      const row = await repository.touchSession(hash, SESSION_IDLE_MINUTES)
      if (!row) {
        cache.delete(key)
        return null
      }
      if (cache.size >= CACHE_LIMIT) cache.clear()
      const user = publicUser(row)
      cache.set(key, { user, until: now() + CACHE_MS })
      return user
    },

    async logout(token) {
      if (!token) return
      const hash = sha256(token)
      cache.delete(hash.toString('hex'))
      await repository.deleteSession(hash)
    },
  }
}
