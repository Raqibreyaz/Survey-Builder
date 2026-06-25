import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import {
  api,
  type LongTextConfig,
  type MultipleChoiceConfig,
  type Question,
  type QuestionConfig,
  type QuestionType,
  type RatingConfig,
  type ShortTextConfig,
  type SingleSelectConfig,
  type Survey,
} from '../../../../lib/api'

export const Route = createFileRoute('/dashboard/surveys/$surveyId/builder')({
  component: BuilderPage,
})

const TYPE_LABELS: Record<QuestionType, string> = {
  short_text: 'Short Text',
  long_text: 'Long Text',
  multiple_choice: 'Multiple Choice',
  single_select: 'Single Select',
  rating: 'Rating',
}

const TYPE_ICONS: Record<QuestionType, string> = {
  short_text: '✏️',
  long_text: '📄',
  multiple_choice: '☑️',
  single_select: '🔘',
  rating: '⭐',
}

function defaultConfig(type: QuestionType): QuestionConfig {
  switch (type) {
    case 'short_text':
      return { placeholder: 'Your answer...' }
    case 'long_text':
      return { placeholder: 'Tell us more...', rows: 4 }
    case 'multiple_choice':
      return { options: ['Option A', 'Option B'], allow_multiple: false }
    case 'single_select':
      return { options: ['Option A', 'Option B'] }
    case 'rating':
      return { min: 1, max: 5, labels: { min: 'Poor', max: 'Excellent' } }
  }
}

// ─── Sortable Question Card ───────────────────────────────────────────────────
function SortableQuestionCard({
  question,
  isActive,
  onClick,
  onDelete,
}: {
  question: Question
  isActive: boolean
  onClick: () => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: question.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  return (
    <div ref={setNodeRef} style={style}>
      {/* biome-ignore lint/a11y/useSemanticElements: Contains nested buttons, cannot be a button */}
      <div
        className={`q-card ${isActive ? 'active' : ''}`}
        id={`q-card-${question.id}`}
        onClick={onClick}
        onKeyDown={(e) => e.key === 'Enter' && onClick()}
        role="button"
        tabIndex={0}
      >
        <span className="q-card-drag" {...attributes} {...listeners} title="Drag to reorder">
          ⠿
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="q-card-label">{question.label}</div>
          <div
            style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.1rem' }}
          >
            {TYPE_ICONS[question.type as QuestionType]} {TYPE_LABELS[question.type as QuestionType]}
            {question.required ? ' · Required' : ''}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          style={{ flexShrink: 0 }}
          title="Delete question"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
        >
          🗑️
        </button>
      </div>
    </div>
  )
}

// ─── Type Selector ────────────────────────────────────────────────────────────
function TypeSelector({ onSelect }: { onSelect: (type: QuestionType) => void }) {
  const types: QuestionType[] = [
    'short_text',
    'long_text',
    'multiple_choice',
    'single_select',
    'rating',
  ]

  return (
    <div style={{ padding: '1rem' }}>
      <p className="text-sm text-muted" style={{ marginBottom: '0.75rem', fontWeight: 500 }}>
        Choose question type
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {types.map((type) => (
          <button
            key={type}
            type="button"
            id={`add-type-${type}`}
            className="btn btn-secondary"
            style={{ justifyContent: 'flex-start', gap: '0.5rem' }}
            onClick={() => onSelect(type)}
          >
            <span>{TYPE_ICONS[type]}</span>
            {TYPE_LABELS[type]}
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── Options Editor ───────────────────────────────────────────────────────────
function OptionsEditor({
  options,
  onChange,
}: {
  options: string[]
  onChange: (opts: string[]) => void
}) {
  return (
    <div className="field">
      <div className="field-label">Options</div>
      <div className="options-list">
        {options.map((opt, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: primitive string array without unique ids
          <div key={i} className="option-row">
            <input
              id={`option-${i}`}
              type="text"
              className="input"
              value={opt}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const next = [...options]
                next[i] = e.target.value
                onChange(next)
              }}
              placeholder={`Option ${i + 1}`}
            />
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              title="Remove"
              onClick={() => onChange(options.filter((_, idx) => idx !== i))}
              disabled={options.length <= 1}
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          id="add-option-btn"
          className="btn btn-ghost btn-sm"
          onClick={() => onChange([...options, `Option ${options.length + 1}`])}
        >
          + Add option
        </button>
      </div>
    </div>
  )
}

// ─── Question Editor Panel ────────────────────────────────────────────────────
interface EditorState {
  mode: 'none' | 'add' | 'edit'
  selectedType?: QuestionType
  question?: Question
}

function QuestionEditor({
  surveyId,
  state,
  onSaved,
  onCancel,
}: {
  surveyId: string
  state: EditorState
  onSaved: (question: Question, isNew: boolean) => void
  onCancel: () => void
}) {
  const [label, setLabel] = useState('')
  const [description, setDescription] = useState('')
  const [required, setRequired] = useState(false)
  const [config, setConfig] = useState<QuestionConfig>({ placeholder: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Reset form when selection changes
  useEffect(() => {
    if (state.mode === 'edit' && state.question) {
      const q = state.question
      setLabel(q.label)
      setDescription(q.description ?? '')
      setRequired(q.required === 1)
      try {
        setConfig(JSON.parse(q.config) as QuestionConfig)
      } catch {
        setConfig(defaultConfig(q.type as QuestionType))
      }
    } else if (state.mode === 'add' && state.selectedType) {
      setLabel('')
      setDescription('')
      setRequired(false)
      setConfig(defaultConfig(state.selectedType))
    }
    setError('')
  }, [state])

  const questionType =
    state.mode === 'edit' ? (state.question?.type as QuestionType) : state.selectedType

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!label.trim() || !questionType) return
    setLoading(true)
    setError('')
    try {
      let saved: Question
      if (state.mode === 'add') {
        saved = await api.questions.add(surveyId, {
          type: questionType,
          label: label.trim(),
          description: description.trim() || undefined,
          required,
          config,
        })
        onSaved(saved, true)
      } else if (state.mode === 'edit' && state.question) {
        saved = await api.questions.update(surveyId, state.question.id, {
          label: label.trim(),
          description: description.trim() || undefined,
          required: required ? 1 : 0,
          config,
        })
        onSaved(saved, false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setLoading(false)
    }
  }

  if (state.mode === 'none') {
    return (
      <div className="q-editor">
        <div className="empty-state" style={{ padding: '3rem 1rem' }}>
          <div className="empty-state-icon">👈</div>
          <h3>Select a question</h3>
          <p>Click a question on the left to edit it, or add a new one.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="q-editor">
      <div className="q-editor-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span>{questionType ? TYPE_ICONS[questionType] : ''}</span>
          <span className="q-editor-title">
            {state.mode === 'add'
              ? `Add ${questionType ? TYPE_LABELS[questionType] : ''}`
              : 'Edit Question'}
          </span>
        </div>
      </div>

      <form className="q-editor-form" onSubmit={handleSave}>
        <div className="field">
          <label htmlFor="q-label" className="field-label">
            Question label <span style={{ color: 'var(--color-error)' }}>*</span>
          </label>
          <input
            id="q-label"
            type="text"
            className="input"
            placeholder="e.g. What is your name?"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="q-description" className="field-label">
            Description <span className="text-muted">(optional)</span>
          </label>
          <input
            id="q-description"
            type="text"
            className="input"
            placeholder="Helper text shown below the question"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <label className="toggle">
          <input
            id="q-required"
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
          />
          <span className={`toggle-track ${required ? 'checked' : ''}`}>
            <span className="toggle-thumb" />
          </span>
          <span className="text-sm">Required</span>
        </label>

        {/* Type-specific config fields */}
        {questionType === 'short_text' && (
          <div className="field">
            <label htmlFor="config-placeholder" className="field-label">
              Placeholder
            </label>
            <input
              id="config-placeholder"
              type="text"
              className="input"
              value={(config as ShortTextConfig).placeholder ?? ''}
              onChange={(e) => setConfig({ ...config, placeholder: e.target.value })}
            />
          </div>
        )}

        {questionType === 'long_text' && (
          <>
            <div className="field">
              <label htmlFor="config-lt-placeholder" className="field-label">
                Placeholder
              </label>
              <input
                id="config-lt-placeholder"
                type="text"
                className="input"
                value={(config as LongTextConfig).placeholder ?? ''}
                onChange={(e) => setConfig({ ...config, placeholder: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="config-rows" className="field-label">
                Rows
              </label>
              <input
                id="config-rows"
                type="number"
                className="input"
                min={2}
                max={20}
                value={(config as LongTextConfig).rows ?? 4}
                onChange={(e) =>
                  setConfig({ ...config, rows: Number.parseInt(e.target.value, 10) })
                }
              />
            </div>
          </>
        )}

        {questionType === 'multiple_choice' && (
          <>
            <OptionsEditor
              options={(config as MultipleChoiceConfig).options ?? []}
              onChange={(opts) => setConfig({ ...(config as MultipleChoiceConfig), options: opts })}
            />
            <label className="toggle">
              <input
                id="config-allow-multiple"
                type="checkbox"
                checked={(config as MultipleChoiceConfig).allow_multiple ?? false}
                onChange={(e) =>
                  setConfig({
                    ...(config as MultipleChoiceConfig),
                    allow_multiple: e.target.checked,
                  })
                }
              />
              <span
                className={`toggle-track ${(config as MultipleChoiceConfig).allow_multiple ? 'checked' : ''}`}
              >
                <span className="toggle-thumb" />
              </span>
              <span className="text-sm">Allow multiple selections</span>
            </label>
          </>
        )}

        {questionType === 'single_select' && (
          <OptionsEditor
            options={(config as SingleSelectConfig).options ?? []}
            onChange={(opts) => setConfig({ options: opts })}
          />
        )}

        {questionType === 'rating' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="field">
                <label htmlFor="config-min" className="field-label">
                  Min value
                </label>
                <input
                  id="config-min"
                  type="number"
                  className="input"
                  value={(config as RatingConfig).min ?? 1}
                  onChange={(e) =>
                    setConfig({
                      ...(config as RatingConfig),
                      min: Number.parseInt(e.target.value, 10),
                    })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="config-max" className="field-label">
                  Max value
                </label>
                <input
                  id="config-max"
                  type="number"
                  className="input"
                  value={(config as RatingConfig).max ?? 5}
                  onChange={(e) =>
                    setConfig({
                      ...(config as RatingConfig),
                      max: Number.parseInt(e.target.value, 10),
                    })
                  }
                />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="field">
                <label htmlFor="config-min-label" className="field-label">
                  Min label
                </label>
                <input
                  id="config-min-label"
                  type="text"
                  className="input"
                  placeholder="e.g. Poor"
                  value={(config as RatingConfig).labels?.min ?? ''}
                  onChange={(e) =>
                    setConfig({
                      ...(config as RatingConfig),
                      labels: { ...(config as RatingConfig).labels, min: e.target.value },
                    })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="config-max-label" className="field-label">
                  Max label
                </label>
                <input
                  id="config-max-label"
                  type="text"
                  className="input"
                  placeholder="e.g. Excellent"
                  value={(config as RatingConfig).labels?.max ?? ''}
                  onChange={(e) =>
                    setConfig({
                      ...(config as RatingConfig),
                      labels: { ...(config as RatingConfig).labels, max: e.target.value },
                    })
                  }
                />
              </div>
            </div>
          </>
        )}

        {error && <p className="field-error">{error}</p>}

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            id="save-question-btn"
            type="submit"
            className="btn btn-primary"
            disabled={loading || !label.trim()}
          >
            {loading ? (
              <>
                <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />{' '}
                Saving…
              </>
            ) : (
              'Save question'
            )}
          </button>
          <button
            id="cancel-question-btn"
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

// ─── Builder Page ─────────────────────────────────────────────────────────────
function BuilderPage() {
  const { surveyId } = Route.useParams()
  const _navigate = useNavigate()

  const [survey, setSurvey] = useState<Survey | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [editorState, setEditorState] = useState<EditorState>({ mode: 'none' })
  const [toast, setToast] = useState('')
  const [titleEditing, setTitleEditing] = useState(false)
  const titleInputRef = useRef<HTMLInputElement>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const fetchSurvey = useCallback(async () => {
    try {
      const data = await api.surveys.get(surveyId)
      setSurvey(data)
      setQuestions(data.questions.sort((a, b) => a.order_index - b.order_index))
    } catch {
      showToast('Failed to load survey')
    } finally {
      setLoading(false)
    }
  }, [surveyId, showToast])

  useEffect(() => {
    fetchSurvey()
  }, [fetchSurvey])

  // Inline title save
  async function saveTitle(newTitle: string) {
    if (!newTitle.trim() || !survey) return
    try {
      const updated = await api.surveys.update(surveyId, { title: newTitle.trim() })
      setSurvey((s) => (s ? { ...s, title: updated?.title ?? newTitle } : s))
    } catch {
      showToast('Failed to update title')
    }
    setTitleEditing(false)
  }

  // Drag end — optimistic reorder
  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = questions.findIndex((q) => q.id === active.id)
    const newIndex = questions.findIndex((q) => q.id === over.id)
    const reordered = arrayMove(questions, oldIndex, newIndex).map((q, idx) => ({
      ...q,
      order_index: idx,
    }))

    setQuestions(reordered) // optimistic update
    try {
      await api.questions.reorder(
        surveyId,
        reordered.map((q) => ({ id: q.id, order_index: q.order_index })),
      )
    } catch {
      showToast('Failed to save order')
      fetchSurvey() // rollback
    }
  }

  async function handleDeleteQuestion(questionId: string) {
    if (!confirm('Delete this question?')) return
    const prev = questions
    setQuestions((q) => q.filter((x) => x.id !== questionId))
    if (editorState.question?.id === questionId) setEditorState({ mode: 'none' })
    try {
      await api.questions.delete(surveyId, questionId)
      showToast('Question deleted')
    } catch {
      setQuestions(prev)
      showToast('Failed to delete question')
    }
  }

  function handleQuestionSaved(saved: Question, isNew: boolean) {
    if (isNew) {
      setQuestions((prev) => [...prev, saved])
    } else {
      setQuestions((prev) => prev.map((q) => (q.id === saved.id ? saved : q)))
    }
    setEditorState({ mode: 'edit', question: saved })
    showToast(isNew ? 'Question added!' : 'Question saved!')
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <div className="spinner spinner-lg" />
      </div>
    )
  }

  if (!survey) {
    return (
      <div className="page">
        <p>
          Survey not found. <a href="/dashboard">Back to dashboard</a>
        </p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 60px)' }}>
      {/* Top bar */}
      <div className="builder-topbar">
        {titleEditing ? (
          <input
            ref={titleInputRef}
            type="text"
            className="inline-edit"
            defaultValue={survey.title}
            onBlur={(e) => saveTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveTitle((e.target as HTMLInputElement).value)
              if (e.key === 'Escape') setTitleEditing(false)
            }}
            id="survey-title-input"
          />
        ) : (
          <button
            type="button"
            id="survey-title-btn"
            className="inline-edit"
            style={{
              cursor: 'pointer',
              background: 'transparent',
              border: '1.5px solid transparent',
            }}
            onClick={() => setTitleEditing(true)}
            title="Click to edit title"
          >
            {survey.title}
          </button>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', marginLeft: 'auto' }}>
          <a
            id="preview-btn"
            href={`/s/${surveyId}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            👁 Preview
          </a>
          <Link
            id="branding-btn"
            to="/dashboard/surveys/$surveyId/branding"
            params={{ surveyId }}
            className="btn btn-secondary btn-sm"
          >
            🎨 Branding
          </Link>
          <Link
            id="responses-nav-btn"
            to="/dashboard/surveys/$surveyId/responses"
            params={{ surveyId }}
            className="btn btn-secondary btn-sm"
          >
            📊 Responses
          </Link>
          <Link to="/dashboard" className="btn btn-ghost btn-sm" id="back-to-dashboard">
            ← Dashboard
          </Link>
        </div>
      </div>

      {/* Main layout */}
      <div className="builder-layout" style={{ flex: 1 }}>
        {/* Left sidebar — question list */}
        <aside className="builder-sidebar">
          <div className="builder-sidebar-header">Questions ({questions.length})</div>

          <div className="builder-sidebar-list">
            {questions.length === 0 && editorState.mode !== 'add' && (
              <div
                style={{
                  padding: '1.5rem',
                  textAlign: 'center',
                  color: 'var(--color-text-muted)',
                  fontSize: '0.875rem',
                }}
              >
                No questions yet. Add one below.
              </div>
            )}

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={questions.map((q) => q.id)}
                strategy={verticalListSortingStrategy}
              >
                {questions.map((q) => (
                  <SortableQuestionCard
                    key={q.id}
                    question={q}
                    isActive={editorState.mode === 'edit' && editorState.question?.id === q.id}
                    onClick={() => setEditorState({ mode: 'edit', question: q })}
                    onDelete={() => handleDeleteQuestion(q.id)}
                  />
                ))}
              </SortableContext>
            </DndContext>

            {/* Type selector shown inline in sidebar */}
            {editorState.mode === 'add' && !editorState.selectedType && (
              <TypeSelector
                onSelect={(type) => setEditorState({ mode: 'add', selectedType: type })}
              />
            )}
          </div>

          <div className="builder-sidebar-footer">
            <button
              id="add-question-btn"
              type="button"
              className="btn btn-primary w-full"
              style={{ justifyContent: 'center' }}
              onClick={() => setEditorState({ mode: 'add' })}
            >
              + Add Question
            </button>
          </div>
        </aside>

        {/* Right panel — editor */}
        <div className="builder-main">
          <QuestionEditor
            surveyId={surveyId}
            state={editorState}
            onSaved={handleQuestionSaved}
            onCancel={() => setEditorState({ mode: 'none' })}
          />
        </div>
      </div>

      {toast && <div className="toast success">{toast}</div>}
    </div>
  )
}
