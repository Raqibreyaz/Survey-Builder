import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { api } from '../../../lib/api'

export const Route = createFileRoute('/dashboard/surveys/new')({
  component: NewSurveyPage,
})

function NewSurveyPage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [primaryColor, setPrimaryColor] = useState('#3B82F6')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setLoading(true)
    setError('')
    try {
      const survey = await api.surveys.create({
        title: title.trim(),
        description: description.trim() || undefined,
        primary_color: primaryColor,
      })
      navigate({ to: '/dashboard/surveys/$surveyId/builder', params: { surveyId: survey.id } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create survey')
      setLoading(false)
    }
  }

  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">New Survey</h1>
          <p className="text-muted text-sm" style={{ marginTop: '0.25rem' }}>
            Set the basics — you can edit everything in the builder
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
          >
            <div className="field">
              <label htmlFor="survey-title" className="field-label">
                Survey title <span style={{ color: 'var(--color-error)' }}>*</span>
              </label>
              <input
                id="survey-title"
                type="text"
                className="input"
                placeholder="e.g. Customer Feedback Q3"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="field">
              <label htmlFor="survey-description" className="field-label">
                Description <span className="text-muted">(optional)</span>
              </label>
              <textarea
                id="survey-description"
                className="textarea"
                placeholder="What is this survey about?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                disabled={loading}
              />
            </div>

            <div className="field">
              <label htmlFor="survey-color" className="field-label">
                Brand color
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <input
                  id="survey-color"
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  disabled={loading}
                  style={{
                    width: 44,
                    height: 44,
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius)',
                  }}
                />
                <code style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
                  {primaryColor}
                </code>
                <div
                  style={{
                    width: 120,
                    height: 36,
                    borderRadius: 'var(--radius)',
                    background: primaryColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  Preview
                </div>
              </div>
            </div>

            {error && (
              <p
                className="field-error"
                style={{
                  padding: '0.5rem 0.75rem',
                  background: 'var(--color-error-light)',
                  borderRadius: 'var(--radius)',
                }}
              >
                {error}
              </p>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                id="cancel-new-survey"
                className="btn btn-secondary"
                onClick={() => navigate({ to: '/dashboard' })}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                id="create-survey-btn"
                type="submit"
                className="btn btn-primary"
                disabled={loading || !title.trim()}
              >
                {loading ? (
                  <>
                    <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                    Creating…
                  </>
                ) : (
                  'Create & open builder →'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
