import { describe, expect, it, vi } from 'vitest'
import { fetchSessionUser, signOut } from './session.js'

const reply = (status, body = {}) => vi.fn(async () => ({ ok: status < 300, status, json: async () => body }))

describe('session', () => {
  it('returns the signed-in user, null when signed out, undefined when unsure', async () => {
    expect(await fetchSessionUser(reply(200, { user: { username: 'a' } }))).toEqual({ username: 'a' })
    expect(await fetchSessionUser(reply(401))).toBeNull()
    expect(await fetchSessionUser(reply(502))).toBeUndefined()
    expect(await fetchSessionUser(vi.fn(async () => { throw new Error('offline') }))).toBeUndefined()
  })

  it('signs out with a JSON POST and reports failure', async () => {
    const ok = reply(204)
    await signOut(ok)
    expect(ok.mock.calls[0][1].method).toBe('POST')
    await expect(signOut(reply(500))).rejects.toThrow(/500/)
  })
})
