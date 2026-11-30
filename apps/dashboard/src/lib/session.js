// The signed-in user. nginx and the API refuse requests without a session; this keeps the open page in step with that.
import { API_BASE, LOGIN_PATH } from './paths.js'

export { LOGIN_PATH }

// -> the user, or null when the session is over. undefined = could not tell (network/server hiccup): change nothing.
export async function fetchSessionUser(fetchImpl = fetch) {
  try {
    const response = await fetchImpl(`${API_BASE}/auth/me`)
    if (response.status === 401) return null
    if (!response.ok) return undefined
    return (await response.json()).user
  } catch {
    return undefined
  }
}

export async function signOut(fetchImpl = fetch) {
  const response = await fetchImpl(`${API_BASE}/auth/logout`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  })
  if (!response.ok) throw new Error(`Sign-out failed (${response.status})`)
}
