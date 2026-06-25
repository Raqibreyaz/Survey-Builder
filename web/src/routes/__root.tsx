import { createRootRoute, Link, Outlet, useRouter } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/router-devtools'
import { useCallback, useEffect, useState } from 'react'
import { AuthProvider, useAuth } from '../lib/auth'
import '../styles/globals.css'

function NavBar() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [dark, setDark] = useState(() => {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('theme') : null
    return stored === 'dark'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {}
  }, [dark])

  const handleLogout = useCallback(async () => {
    await logout()
    router.navigate({ to: '/' })
  }, [logout, router])

  return (
    <nav className="nav" aria-label="Main navigation">
      <Link to="/" className="nav-logo">
        📋 <span>SurveyBuilder</span>
      </Link>
      <div className="nav-links">
        {user && (
          <Link to="/dashboard" className="nav-link" activeProps={{ className: 'nav-link active' }}>
            Dashboard
          </Link>
        )}
        <button
          id="theme-toggle"
          className="btn btn-ghost btn-sm"
          type="button"
          onClick={() => setDark((d) => !d)}
          aria-label="Toggle dark mode"
          title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {dark ? '☀️' : '🌙'}
        </button>
        {user ? (
          <button
            id="logout-btn"
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={handleLogout}
          >
            Log out
          </button>
        ) : (
          <Link id="login-nav-link" to="/auth/login" className="btn btn-primary btn-sm">
            Log in
          </Link>
        )}
      </div>
    </nav>
  )
}

function RootLayout() {
  return (
    <AuthProvider>
      <NavBar />
      <Outlet />
      {import.meta.env.DEV && <TanStackRouterDevtools />}
    </AuthProvider>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
})
