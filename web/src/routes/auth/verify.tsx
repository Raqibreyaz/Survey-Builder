import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useAuth } from '../../lib/auth'

export const Route = createFileRoute('/auth/verify')({
  component: VerifyPage,
})

function VerifyPage() {
  const navigate = useNavigate()
  const { refetch } = useAuth()
  const [error, setError] = useState('')

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search)
    const token = searchParams.get('token')

    if (!token) {
      setError('No token found in URL')
      return
    }

    async function verify() {
      try {
        // Call verify endpoint. The backend sets the session cookie and redirects,
        // but fetch follows it — we just need the cookie to be set.
        const res = await fetch(`/api/auth/verify?token=${token}`, {
          credentials: 'include',
          redirect: 'manual', // Don't auto-follow redirect; just grab the cookie
        })

        // Opaque redirect (type "opaqueredirect") means the server issued a redirect
        // and cookie was set. Status 0 = opaque, or 3xx = plain redirect.
        if (
          res.type === 'opaqueredirect' ||
          res.status === 200 ||
          (res.status >= 300 && res.status < 400)
        ) {
          await refetch()
          navigate({ to: '/dashboard' })
        } else {
          let message = 'Verification failed'
          try {
            const data = (await res.json()) as { error?: string }
            message = data.error ?? message
          } catch {}
          setError(message)
        }
      } catch {
        setError('Network error — please try again')
      }
    }

    verify()
  }, [navigate, refetch])

  if (error) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>❌</div>
          <h1 className="auth-title">Link expired</h1>
          <p className="auth-subtitle" style={{ marginBottom: '1.5rem' }}>
            {error}
          </p>
          <a
            id="back-to-login"
            href="/auth/login"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', display: 'flex' }}
          >
            Try again
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <div className="spinner spinner-lg" style={{ margin: '0 auto 1.5rem' }} />
        <h1 className="auth-title">Verifying your link…</h1>
        <p className="auth-subtitle" style={{ marginBottom: 0 }}>
          Hang tight while we log you in
        </p>
      </div>
    </div>
  )
}
