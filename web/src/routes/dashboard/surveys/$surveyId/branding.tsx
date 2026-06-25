import { createFileRoute, Link } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { api, type Survey } from '../../../../lib/api'

export const Route = createFileRoute('/dashboard/surveys/$surveyId/branding')({
  component: BrandingPage,
})

function BrandingPage() {
  const { surveyId } = Route.useParams()
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')

  const [primaryColor, setPrimaryColor] = useState('#3B82F6')
  const [logoUrl, setLogoUrl] = useState('')
  const [logoValid, setLogoValid] = useState(false)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }, [])

  const fetchSurvey = useCallback(async () => {
    try {
      const data = await api.surveys.get(surveyId)
      setSurvey(data)
      setPrimaryColor(data.primary_color)
      setLogoUrl(data.logo_url ?? '')
    } catch {
      showToast('Failed to load survey')
    } finally {
      setLoading(false)
    }
  }, [surveyId, showToast])

  useEffect(() => {
    fetchSurvey()
  }, [fetchSurvey])

  // Check if logo URL resolves
  useEffect(() => {
    if (!logoUrl) {
      setLogoValid(false)
      return
    }
    const img = new Image()
    img.onload = () => setLogoValid(true)
    img.onerror = () => setLogoValid(false)
    img.src = logoUrl
  }, [logoUrl])

  async function handleSave() {
    setSaving(true)
    try {
      await api.surveys.update(surveyId, {
        primary_color: primaryColor,
        logo_url: logoUrl || undefined,
      })
      showToast('Branding saved! ✨')
      setSurvey((s) =>
        s ? { ...s, primary_color: primaryColor, logo_url: logoUrl || undefined } : s,
      )
    } catch {
      showToast('Failed to save branding')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <div className="spinner spinner-lg" />
      </div>
    )
  }

  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Branding</h1>
          <p className="text-muted text-sm" style={{ marginTop: '0.25rem' }}>
            Customize how your survey looks to respondents
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link
            id="back-to-builder"
            to="/dashboard/surveys/$surveyId/builder"
            params={{ surveyId }}
            className="btn btn-secondary"
          >
            ← Back to Builder
          </Link>
          <button
            id="save-branding-btn"
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <>
                <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />{' '}
                Saving…
              </>
            ) : (
              'Save Branding'
            )}
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '1.5rem',
          alignItems: 'start',
        }}
      >
        {/* Controls */}
        <div className="card">
          <div
            className="card-body"
            style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
          >
            <div className="field">
              <label htmlFor="brand-color" className="field-label">
                Primary color
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <input
                  id="brand-color"
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  style={{
                    width: 56,
                    height: 56,
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius)',
                    padding: 0,
                  }}
                />
                <div>
                  <code style={{ fontWeight: 600, fontSize: '1rem' }}>{primaryColor}</code>
                  <p className="field-hint" style={{ marginTop: '0.2rem' }}>
                    Applied to buttons, progress, and accents
                  </p>
                </div>
              </div>

              {/* Color palette suggestions */}
              <div
                style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}
              >
                {[
                  '#3B82F6',
                  '#8B5CF6',
                  '#EC4899',
                  '#EF4444',
                  '#F97316',
                  '#10B981',
                  '#06B6D4',
                  '#1a1a2e',
                ].map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={c}
                    onClick={() => setPrimaryColor(c)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: c,
                      border:
                        primaryColor === c
                          ? '3px solid var(--color-text)'
                          : '2px solid transparent',
                      cursor: 'pointer',
                      transition: 'border var(--transition)',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="logo-url" className="field-label">
                Logo URL
              </label>
              <input
                id="logo-url"
                type="url"
                className="input"
                placeholder="https://example.com/logo.png"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
              />
              <p className="field-hint">
                {logoUrl && !logoValid
                  ? '⚠️ URL could not be loaded as an image'
                  : 'Enter a public image URL to display your logo'}
              </p>
              {logoValid && (
                <img
                  src={logoUrl}
                  alt="Logo preview"
                  style={{
                    maxHeight: 60,
                    marginTop: '0.5rem',
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--color-border)',
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Live preview */}
        <div>
          <p
            className="text-sm text-muted font-semibold"
            style={{ marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}
          >
            Live Preview
          </p>
          <div className="branding-preview">
            <div className="branding-preview-card">
              <div className="branding-preview-header">
                {logoValid ? (
                  <img src={logoUrl} alt="Logo" className="branding-preview-logo" />
                ) : (
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 'var(--radius)',
                      background: primaryColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1rem',
                    }}
                  >
                    📋
                  </div>
                )}
                <div>
                  <div className="branding-preview-title">{survey?.title ?? 'Survey Title'}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    {survey?.description ?? 'Survey description goes here'}
                  </div>
                </div>
              </div>
              <div className="branding-preview-bar" style={{ background: primaryColor }} />
              <div className="branding-preview-body">
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                    Sample question *
                  </div>
                  <div
                    style={{
                      border: `2px solid ${primaryColor}`,
                      borderRadius: 'var(--radius)',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.875rem',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Your answer...
                  </div>
                </div>
                <button
                  type="button"
                  style={{
                    background: primaryColor,
                    color: '#fff',
                    border: 'none',
                    padding: '0.5rem 1.25rem',
                    borderRadius: 'var(--radius)',
                    fontWeight: 600,
                    cursor: 'default',
                    fontSize: '0.875rem',
                  }}
                >
                  Submit →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {toast && <div className="toast success">{toast}</div>}
    </div>
  )
}
