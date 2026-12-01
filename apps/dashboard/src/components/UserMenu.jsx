import { useEffect, useState } from 'react'
import { LogOut, UserRound } from 'lucide-react'
import { LOGIN_PATH, fetchSessionUser, signOut } from '../lib/session.js'

const RECHECK_MS = 60_000

// Shows who is signed in with a sign-out button, and returns to the login page once the session is over.
function UserMenu() {
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const check = async () => {
      const result = await fetchSessionUser()
      if (!active || result === undefined) return
      if (result === null) window.location.replace(LOGIN_PATH)
      else setUser(result)
    }
    check()
    const timer = setInterval(check, RECHECK_MS)
    // also when the tab is shown again, e.g. after signing out in another tab
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [])

  async function handleSignOut() {
    setError('')
    try {
      await signOut()
      window.location.replace(LOGIN_PATH)
    } catch {
      setError('Could not sign out. Try again.')
    }
  }

  if (!user) return null
  return (
    <div className="user-menu">
      <span className="user-menu__name" title={user.role}><UserRound size={16} aria-hidden="true" />{user.fullName || user.username}</span>
      <button type="button" className="user-menu__signout" onClick={handleSignOut} aria-label="Sign out"><LogOut size={16} aria-hidden="true" /><span>Sign out</span></button>
      {error && <span className="user-menu__error" role="alert">{error}</span>}
    </div>
  )
}

export default UserMenu
