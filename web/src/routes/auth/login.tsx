import { createFileRoute } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { useAuth } from '../../lib/auth'

export const Route = createFileRoute('/auth/login')({
  component: LoginPage,
})

function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'sent' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setStatus('loading')
    setErrorMsg('')
    try {
      await login(email.trim())
      setStatus('sent')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong')
      setStatus('error')
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        {status === 'sent' ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📬</div>
            <h2 className="auth-title">Check the terminal!</h2>
            <p className="auth-subtitle" style={{ marginBottom: 0 }}>
              In dev mode, the magic link is printed to the API server terminal. Copy it and paste
              it into your browser to log in.
            </p>
            <div
              style={{
                marginTop: '1.5rem',
                padding: '0.75rem 1rem',
                background: 'var(--color-surface-2)',
                borderRadius: 'var(--radius)',
                fontSize: '0.8rem',
                color: 'var(--color-text-muted)',
                textAlign: 'left',
              }}
            >
              <code>
                🔗 Magic Link for {email}:<br />
                http://localhost:5173/auth/verify?token=...
              </code>
            </div>
            <button
              id="resend-btn"
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: '1rem' }}
              onClick={() => setStatus('idle')}
            >
              Try a different email
            </button>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: '1.75rem' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📋</div>
              <h1 className="auth-title">Welcome back</h1>
              <p className="auth-subtitle">Enter your email and we'll send you a magic link</p>
            </div>
            <form
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
            >
              <div className="field">
                <label htmlFor="email-input" className="field-label">
                  Email address
                </label>
                <input
                  id="email-input"
                  type="email"
                  className={`input ${status === 'error' ? 'error' : ''}`}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={status === 'loading'}
                />
                {status === 'error' && <p className="field-error">{errorMsg}</p>}
              </div>
              <button
                id="login-submit-btn"
                type="submit"
                className="btn btn-primary"
                disabled={status === 'loading' || !email.trim()}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                {status === 'loading' ? (
                  <>
                    <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                    Sending…
                  </>
                ) : (
                  'Send magic link'
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
