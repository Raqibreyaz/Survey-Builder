import { createFileRoute } from '@tanstack/react-router'
import { type FormEvent, useEffect, useState } from 'react'
import {
  api,
  type MultipleChoiceConfig,
  type PublicSurvey,
  type Question,
  type RatingConfig,
  type SingleSelectConfig,
} from '../../lib/api'

export const Route = createFileRoute('/s/$surveySlug')({
  component: PublicSurveyPage,
})

type AnswerMap = Record<string, string>

// ─── Question renderers ───────────────────────────────────────────────────────
function ShortTextQuestion({
  question,
  value,
  onChange,
  hasError,
}: {
  question: Question
  value: string
  onChange: (v: string) => void
  hasError: boolean
}) {
  let cfg: { placeholder?: string } = {}
  try {
    cfg = JSON.parse(question.config) as { placeholder?: string }
  } catch {}

  return (
    <input
      id={`answer-${question.id}`}
      type="text"
      className={`input ${hasError ? 'error' : ''}`}
      placeholder={cfg.placeholder ?? 'Your answer...'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

function LongTextQuestion({
  question,
  value,
  onChange,
  hasError,
}: {
  question: Question
  value: string
  onChange: (v: string) => void
  hasError: boolean
}) {
  let cfg: { placeholder?: string; rows?: number } = {}
  try {
    cfg = JSON.parse(question.config) as { placeholder?: string; rows?: number }
  } catch {}

  return (
    <textarea
      id={`answer-${question.id}`}
      className={`textarea ${hasError ? 'error' : ''}`}
      placeholder={cfg.placeholder ?? 'Tell us more...'}
      rows={cfg.rows ?? 4}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

function MultipleChoiceQuestion({
  question,
  value,
  onChange,
  hasError,
}: {
  question: Question
  value: string
  onChange: (v: string) => void
  hasError: boolean
}) {
  let cfg: MultipleChoiceConfig = { options: [], allow_multiple: false }
  try {
    cfg = JSON.parse(question.config) as MultipleChoiceConfig
  } catch {}

  const allowMultiple = cfg.allow_multiple ?? false

  let selected: string[]
  try {
    const p = JSON.parse(value)
    selected = Array.isArray(p) ? p : []
  } catch {
    selected = value ? [value] : []
  }

  function toggle(opt: string) {
    if (allowMultiple) {
      const next = selected.includes(opt) ? selected.filter((x) => x !== opt) : [...selected, opt]
      onChange(JSON.stringify(next))
    } else {
      onChange(JSON.stringify([opt]))
    }
  }

  return (
    <div className={`choice-group ${hasError ? 'error' : ''}`}>
      {(cfg.options ?? []).map((opt) => (
        <label key={opt} className="choice-option">
          <input
            id={`answer-${question.id}-${opt}`}
            type={allowMultiple ? 'checkbox' : 'radio'}
            name={`q-${question.id}`}
            checked={selected.includes(opt)}
            onChange={() => toggle(opt)}
          />
          <span>{opt}</span>
        </label>
      ))}
    </div>
  )
}

function SingleSelectQuestion({
  question,
  value,
  onChange,
  hasError,
}: {
  question: Question
  value: string
  onChange: (v: string) => void
  hasError: boolean
}) {
  let cfg: SingleSelectConfig = { options: [] }
  try {
    cfg = JSON.parse(question.config) as SingleSelectConfig
  } catch {}

  return (
    <div className={`choice-group ${hasError ? 'error' : ''}`}>
      {(cfg.options ?? []).map((opt) => (
        <label key={opt} className="choice-option">
          <input
            id={`answer-${question.id}-${opt}`}
            type="radio"
            name={`q-${question.id}`}
            checked={value === opt}
            onChange={() => onChange(opt)}
          />
          <span>{opt}</span>
        </label>
      ))}
    </div>
  )
}

function RatingQuestion({
  question,
  value,
  onChange,
  hasError,
}: {
  question: Question
  value: string
  onChange: (v: string) => void
  hasError: boolean
}) {
  let cfg: RatingConfig = { min: 1, max: 5 }
  try {
    cfg = JSON.parse(question.config) as RatingConfig
  } catch {}

  const buttons = []
  for (let i = cfg.min; i <= cfg.max; i++) {
    buttons.push(i)
  }

  return (
    <div>
      <div className={`rating-row ${hasError ? 'error' : ''}`}>
        {buttons.map((n) => (
          <button
            key={n}
            id={`answer-${question.id}-${n}`}
            type="button"
            className={`rating-btn ${value === String(n) ? 'selected' : ''}`}
            onClick={() => onChange(String(n))}
          >
            {n}
          </button>
        ))}
      </div>
      {(cfg.labels?.min || cfg.labels?.max) && (
        <div className="rating-labels">
          <span>{cfg.labels.min}</span>
          <span>{cfg.labels.max}</span>
        </div>
      )}
    </div>
  )
}

function QuestionBlock({
  question,
  value,
  onChange,
  hasError,
}: {
  question: Question
  value: string
  onChange: (v: string) => void
  hasError: boolean
}) {
  const props = { question, value, onChange, hasError }

  return (
    <div className="question-block" id={`question-${question.id}`}>
      <div className="question-label">
        {question.label}
        {question.required ? (
          <span className="required-star" title="Required">
            *
          </span>
        ) : null}
      </div>
      {question.description && <div className="question-desc">{question.description}</div>}

      {question.type === 'short_text' && <ShortTextQuestion {...props} />}
      {question.type === 'long_text' && <LongTextQuestion {...props} />}
      {question.type === 'multiple_choice' && <MultipleChoiceQuestion {...props} />}
      {question.type === 'single_select' && <SingleSelectQuestion {...props} />}
      {question.type === 'rating' && <RatingQuestion {...props} />}

      {hasError && (
        <p className="question-error" role="alert">
          This question is required
        </p>
      )}
    </div>
  )
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────
function SurveySkeleton() {
  return (
    <div className="survey-page">
      <div className="survey-container">
        <div className="skeleton" style={{ height: 32, width: '60%', marginBottom: '0.75rem' }} />
        <div className="skeleton" style={{ height: 16, width: '80%', marginBottom: '2rem' }} />
        {[1, 2, 3].map((i) => (
          <div key={i} style={{ marginBottom: '2rem' }}>
            <div
              className="skeleton"
              style={{ height: 20, width: '50%', marginBottom: '0.5rem' }}
            />
            <div className="skeleton" style={{ height: 44, width: '100%' }} />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Public Survey Page ───────────────────────────────────────────────────────
function PublicSurveyPage() {
  const { surveySlug } = Route.useParams()

  const [survey, setSurvey] = useState<PublicSurvey | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [errors, setErrors] = useState<Record<string, boolean>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    api.public
      .getSurvey(surveySlug)
      .then((data) => {
        setSurvey(data)
        // Apply brand color
        document.documentElement.style.setProperty('--survey-primary', data.primary_color)
        document.title = `${data.title} — Survey`
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false))

    // Cleanup on unmount
    return () => {
      document.documentElement.style.removeProperty('--survey-primary')
    }
  }, [surveySlug])

  function setAnswer(questionId: string, value: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }))
    // Clear error when user answers
    if (errors[questionId]) {
      setErrors((prev) => ({ ...prev, [questionId]: false }))
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!survey) return

    // Client-side validation
    const newErrors: Record<string, boolean> = {}
    for (const q of survey.questions) {
      if (q.required) {
        const val = answers[q.id]
        if (!val || val === '[]' || val.trim() === '') {
          newErrors[q.id] = true
        }
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      // Scroll to first error
      const firstErrorId = Object.keys(newErrors)[0]
      document
        .getElementById(`question-${firstErrorId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setSubmitting(true)
    try {
      const answerPayload = survey.questions
        .filter((q) => answers[q.id] !== undefined && answers[q.id] !== '')
        .map((q) => ({ question_id: q.id, value: answers[q.id] ?? '' }))

      await api.public.submitResponse(survey.id, answerPayload)
      setSubmitted(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to submit. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <SurveySkeleton />

  if (notFound || !survey) {
    return (
      <div className="survey-page">
        <div className="survey-container" style={{ textAlign: 'center', paddingTop: '4rem' }}>
          <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔍</div>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Survey not found</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>
            This survey may have been removed or is no longer active.
          </p>
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="survey-page">
        <div className="survey-container">
          <div className="thankyou">
            <div
              className="thankyou-icon"
              style={{
                background: survey.primary_color,
                borderRadius: '50%',
                width: 80,
                height: 80,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.5rem',
              }}
            >
              ✅
            </div>
            <h2 id="thankyou-heading">Thank you!</h2>
            <p>Your response has been recorded. We appreciate your time.</p>
            <button
              id="submit-another-btn"
              type="button"
              className="survey-submit"
              style={{ marginTop: '2rem', display: 'inline-block' }}
              onClick={() => {
                setAnswers({})
                setErrors({})
                setSubmitted(false)
              }}
            >
              Submit another response
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="survey-page">
      <div className="survey-container">
        {/* Survey header */}
        <header className="survey-header">
          {survey.logo_url && (
            <img
              src={survey.logo_url}
              alt="Survey logo"
              className="survey-logo"
              onError={(e) => {
                ;(e.target as HTMLImageElement).style.display = 'none'
              }}
            />
          )}
          <h1 className="survey-title">{survey.title}</h1>
          {survey.description && <p className="survey-description">{survey.description}</p>}
        </header>

        {/* Questions */}
        <form onSubmit={handleSubmit} noValidate id="survey-form">
          {survey.questions.map((q) => (
            <QuestionBlock
              key={q.id}
              question={q as Question}
              value={answers[q.id] ?? ''}
              onChange={(v) => setAnswer(q.id, v)}
              hasError={errors[q.id] ?? false}
            />
          ))}

          <button
            id="survey-submit-btn"
            type="submit"
            className="survey-submit"
            disabled={submitting}
          >
            {submitting ? 'Submitting…' : 'Submit →'}
          </button>
        </form>
      </div>
    </div>
  )
}
