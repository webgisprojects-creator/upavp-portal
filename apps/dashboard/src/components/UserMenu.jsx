import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, LogOut } from 'lucide-react'
import { useDismiss } from '../lib/useDismiss.js'
import { LOGIN_PATH, fetchSessionUser, signOut } from '../lib/session.js'

const RECHECK_MS = 60_000

// Shows who is signed in with a sign-out button, and returns to the login page once the session is over.
function UserMenu() {
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, ref, close)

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
  const name = user.fullName || user.username
  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="user-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="user-menu__avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
        <span className="user-menu__name">{name}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="user-menu__panel" role="menu">
          <div className="user-menu__who">
            <strong>{name}</strong>
            <span>{user.role}</span>
          </div>
          <button type="button" role="menuitem" className="user-menu__item" onClick={handleSignOut}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
          {error && <span className="user-menu__error" role="alert">{error}</span>}
        </div>
      )}
    </div>
  )
}

export default UserMenu
