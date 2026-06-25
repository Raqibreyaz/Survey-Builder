import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { api, type Survey } from '../../lib/api'
import { useAuth } from '../../lib/auth'

export const Route = createFileRoute('/dashboard/')({
  component: DashboardPage,
})

function Toast({ message, type }: { message: string; type: 'success' | 'error' }) {
  return <div className={`toast ${type}`}>{message}</div>
}

function SurveyCard({
  survey,
  onDelete,
  onShare,
}: {
  survey: Survey
  onDelete: (id: string) => void
  onShare: (id: string) => void
}) {
  return (
    <div className="survey-card" id={`survey-card-${survey.id}`}>
      <div className="survey-card-header">
        <span
          className="survey-color-dot"
          style={{ background: survey.primary_color }}
          title={survey.primary_color}
        />
        <div style={{ flex: 1 }}>
          <div className="survey-card-title">{survey.title}</div>
          {survey.description && (
            <div className="survey-card-meta" style={{ marginTop: '0.2rem' }}>
              {survey.description}
            </div>
          )}
        </div>
      </div>
      <div className="survey-card-meta">
        <span>
          {survey.response_count ?? 0}{' '}
          {(survey.response_count ?? 0) === 1 ? 'response' : 'responses'}
        </span>
        {' · '}
        <span>{survey.is_active ? '🟢 Active' : '⏸ Paused'}</span>
      </div>
      <div className="survey-card-actions">
        <Link
          id={`builder-btn-${survey.id}`}
          to="/dashboard/surveys/$surveyId/builder"
          params={{ surveyId: survey.id }}
          className="btn btn-primary btn-sm"
        >
          Open Builder
        </Link>
        <Link
          id={`responses-btn-${survey.id}`}
          to="/dashboard/surveys/$surveyId/responses"
          params={{ surveyId: survey.id }}
          className="btn btn-secondary btn-sm"
        >
          Responses
        </Link>
        <button
          id={`share-btn-${survey.id}`}
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onShare(survey.id)}
        >
          Share 🔗
        </button>
        <button
          id={`delete-btn-${survey.id}`}
          type="button"
          className="btn btn-danger btn-sm"
          onClick={() => onDelete(survey.id)}
        >
          Delete
        </button>
      </div>
    </div>
  )
}

function DashboardPage() {
  const { user, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  useEffect(() => {
    if (!authLoading && !user) {
      navigate({ to: '/auth/login' })
    }
  }, [user, authLoading, navigate])

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }, [])

  const fetchSurveys = useCallback(async () => {
    try {
      const data = await api.surveys.list()
      setSurveys(data)
    } catch {
      showToast('Failed to load surveys', 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    if (user) fetchSurveys()
  }, [user, fetchSurveys])

  async function handleDelete(id: string) {
    if (!confirm('Delete this survey and all its responses? This cannot be undone.')) return
    try {
      await api.surveys.delete(id)
      setSurveys((prev) => prev.filter((s) => s.id !== id))
      showToast('Survey deleted', 'success')
    } catch {
      showToast('Failed to delete survey', 'error')
    }
  }

  async function handleShare(id: string) {
    const url = `${window.location.origin}/s/${id}`
    try {
      await navigator.clipboard.writeText(url)
      showToast('Survey URL copied to clipboard!', 'success')
    } catch {
      showToast(`Share URL: ${url}`, 'error')
    }
  }

  if (authLoading || loading) {
    return (
      <div className="page">
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <div className="spinner spinner-lg" />
        </div>
      </div>
    )
  }

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Surveys</h1>
          <p className="text-muted text-sm" style={{ marginTop: '0.25rem' }}>
            {surveys.length} survey{surveys.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link id="new-survey-btn" to="/dashboard/surveys/new" className="btn btn-primary">
          + New Survey
        </Link>
      </div>

      {surveys.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <h3>No surveys yet</h3>
          <p>Create your first survey and start collecting responses</p>
          <Link
            to="/dashboard/surveys/new"
            className="btn btn-primary btn-lg"
            id="create-first-survey"
          >
            Create your first survey
          </Link>
        </div>
      ) : (
        <div className="grid grid-auto">
          {surveys.map((survey) => (
            <SurveyCard
              key={survey.id}
              survey={survey}
              onDelete={handleDelete}
              onShare={handleShare}
            />
          ))}
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} />}
    </main>
  )
}
