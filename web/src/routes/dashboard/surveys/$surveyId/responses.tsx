import { createFileRoute, Link } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import {
  type Answer,
  api,
  type Question,
  type ResponseSummary,
  type SurveyResponse,
} from '../../../../lib/api'

export const Route = createFileRoute('/dashboard/surveys/$surveyId/responses')({
  component: ResponsesPage,
})

function RatingDisplay({ value }: { value: string }) {
  const n = Number.parseInt(value, 10)
  return (
    <span className="badge" style={{ gap: '0.1rem' }}>
      {'⭐'.repeat(Math.min(n, 10))} {value}
    </span>
  )
}

function AnswerCell({ answer }: { answer: Answer }) {
  const { question_type, value } = answer

  if (question_type === 'rating') {
    return <RatingDisplay value={value} />
  }

  if (question_type === 'multiple_choice') {
    let vals: string[]
    try {
      const parsed = JSON.parse(value)
      vals = Array.isArray(parsed) ? parsed : [value]
    } catch {
      vals = [value]
    }
    return (
      <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
        {vals.map((v, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: primitive string array without unique IDs
          <span key={i} className="badge badge-gray">
            {v}
          </span>
        ))}
      </div>
    )
  }

  return <span style={{ fontSize: '0.875rem' }}>{value}</span>
}

function QuestionSummaryCard({ summary }: { summary: ResponseSummary['questions'][number] }) {
  const { type, label, stats } = summary

  if (type === 'rating') {
    const s = stats as { avg: number; min: number; max: number; count: number }
    return (
      <div className="stat-chip">
        <div
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--color-text)',
            marginBottom: '0.35rem',
            maxWidth: 200,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          ⭐ {label}
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <div>
            <div className="stat-chip-value">{s.avg ? s.avg.toFixed(1) : '—'}</div>
            <div className="stat-chip-label">avg</div>
          </div>
          <div>
            <div className="stat-chip-value">{s.min || '—'}</div>
            <div className="stat-chip-label">min</div>
          </div>
          <div>
            <div className="stat-chip-value">{s.max || '—'}</div>
            <div className="stat-chip-label">max</div>
          </div>
        </div>
      </div>
    )
  }

  if (type === 'multiple_choice' || type === 'single_select') {
    const s = stats as { option_counts: Record<string, number>; count: number }
    const sorted = Object.entries(s.option_counts ?? {}).sort(([, a], [, b]) => b - a)
    return (
      <div className="stat-chip">
        <div
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--color-text)',
            marginBottom: '0.35rem',
            maxWidth: 200,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          ☑️ {label}
        </div>
        {sorted.slice(0, 3).map(([opt, count]) => (
          <div key={opt} style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
            {opt}: <strong>{count}</strong>
          </div>
        ))}
      </div>
    )
  }

  const s = stats as { count: number }
  return (
    <div className="stat-chip">
      <div
        style={{
          fontSize: '0.8rem',
          fontWeight: 600,
          color: 'var(--color-text)',
          marginBottom: '0.35rem',
          maxWidth: 200,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        ✏️ {label}
      </div>
      <div className="stat-chip-value">{s.count}</div>
      <div className="stat-chip-label">answers</div>
    </div>
  )
}

function ResponsesPage() {
  const { surveyId } = Route.useParams()
  const [responses, setResponses] = useState<SurveyResponse[]>([])
  const [summary, setSummary] = useState<ResponseSummary | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    try {
      const [surveyData, responsesData, summaryData] = await Promise.all([
        api.surveys.get(surveyId),
        api.responses.list(surveyId),
        api.responses.summary(surveyId),
      ])
      setQuestions(surveyData.questions.sort((a, b) => a.order_index - b.order_index))
      setResponses(responsesData)
      setSummary(summaryData)
    } catch (err) {
      console.error('Failed to load responses', err)
    } finally {
      setLoading(false)
    }
  }, [surveyId])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <div className="spinner spinner-lg" />
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Responses</h1>
          <p className="text-muted text-sm" style={{ marginTop: '0.25rem' }}>
            {responses.length} {responses.length === 1 ? 'response' : 'responses'} collected
          </p>
        </div>
        <Link
          id="back-to-builder-from-responses"
          to="/dashboard/surveys/$surveyId/builder"
          params={{ surveyId }}
          className="btn btn-secondary"
        >
          ← Builder
        </Link>
      </div>

      {responses.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📭</div>
          <h3>No responses yet</h3>
          <p>Share your survey to start collecting responses</p>
          <button
            type="button"
            id="copy-survey-link"
            className="btn btn-primary"
            onClick={async () => {
              const url = `${window.location.origin}/s/${surveyId}`
              await navigator.clipboard.writeText(url)
              alert(`Copied: ${url}`)
            }}
          >
            Copy survey link
          </button>
        </div>
      ) : (
        <>
          {/* Per-question aggregate stats */}
          {summary && (
            <div>
              <h2
                className="font-semibold text-sm text-muted"
                style={{
                  marginBottom: '0.75rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Summary
              </h2>
              <div className="stats-bar">
                <div className="stat-chip">
                  <div className="stat-chip-value">{summary.total_responses}</div>
                  <div className="stat-chip-label">total responses</div>
                </div>
                {summary.questions.map((q) => (
                  <QuestionSummaryCard key={q.question_id} summary={q} />
                ))}
              </div>
            </div>
          )}

          {/* Full responses table */}
          <div className="card" style={{ marginTop: '1.5rem' }}>
            <div className="card-header">
              <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>All Responses</h2>
            </div>
            <div className="responses-table-wrap">
              <table className="responses-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Submitted</th>
                    {questions.map((q) => (
                      <th key={q.id} title={q.label}>
                        {q.label.length > 30 ? `${q.label.slice(0, 28)}…` : q.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {responses.map((response, idx) => {
                    const answerMap = new Map<string, Answer>(
                      response.answers.map((a) => [a.question_id, a]),
                    )
                    return (
                      <tr key={response.id} id={`response-row-${response.id}`}>
                        <td style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                          {idx + 1}
                        </td>
                        <td
                          style={{
                            color: 'var(--color-text-muted)',
                            fontSize: '0.8rem',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {new Date(response.submitted_at * 1000).toLocaleString()}
                        </td>
                        {questions.map((q) => {
                          const answer = answerMap.get(q.id)
                          return (
                            <td key={q.id}>
                              {answer ? (
                                <AnswerCell answer={{ ...answer, question_type: q.type }} />
                              ) : (
                                <span
                                  style={{ color: 'var(--color-text-subtle)', fontSize: '0.8rem' }}
                                >
                                  —
                                </span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
