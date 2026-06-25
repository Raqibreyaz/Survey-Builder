// Typed API client — all requests go to /api (proxied by Vite → :8787)
// Credentials included on every request for HttpOnly cookie auth

export type QuestionType =
  | 'short_text'
  | 'long_text'
  | 'multiple_choice'
  | 'rating'
  | 'single_select'

export type ShortTextConfig = { placeholder?: string }
export type LongTextConfig = { placeholder?: string; rows?: number }
export type MultipleChoiceConfig = { options: string[]; allow_multiple?: boolean }
export type SingleSelectConfig = { options: string[] }
export type RatingConfig = { min: number; max: number; labels?: { min?: string; max?: string } }

export type QuestionConfig =
  | ShortTextConfig
  | LongTextConfig
  | MultipleChoiceConfig
  | SingleSelectConfig
  | RatingConfig

export interface Survey {
  id: string
  owner_id: string
  title: string
  description?: string
  primary_color: string
  logo_url?: string
  is_active: number
  created_at: number
  updated_at: number
  response_count?: number
}

export interface Question {
  id: string
  survey_id: string
  type: QuestionType
  label: string
  description?: string
  required: number
  order_index: number
  config: string // JSON string, parse it
  created_at: number
}

export interface SurveyWithQuestions extends Survey {
  questions: Question[]
}

export interface Answer {
  id: string
  response_id: string
  question_id: string
  value: string
  question_label?: string
  question_type?: string
}

export interface SurveyResponse {
  id: string
  survey_id: string
  respondent_id: string
  submitted_at: number
  answers: Answer[]
}

export interface ResponseSummary {
  total_responses: number
  questions: Array<{
    question_id: string
    type: QuestionType
    label: string
    stats: Record<string, unknown>
  }>
}

export interface PublicSurvey {
  id: string
  title: string
  description?: string
  primary_color: string
  logo_url?: string
  is_active: number
  created_at: number
  questions: Omit<Question, 'created_at'>[]
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const err = (await res.json()) as { error?: string }
      message = err.error ?? message
    } catch {}
    throw new Error(message)
  }

  return res.json() as Promise<T>
}

export const api = {
  auth: {
    me: () => apiFetch<{ userId: string; email: string }>('/api/auth/me'),
    sendMagicLink: (email: string) =>
      apiFetch<{ message: string }>('/api/auth/magic-link', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  },

  surveys: {
    list: () => apiFetch<Survey[]>('/api/surveys'),
    get: (id: string) => apiFetch<SurveyWithQuestions>(`/api/surveys/${id}`),
    create: (data: { title: string; description?: string; primary_color?: string }) =>
      apiFetch<Survey>('/api/surveys', { method: 'POST', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<
        Pick<Survey, 'title' | 'description' | 'primary_color' | 'logo_url' | 'is_active'>
      >,
    ) => apiFetch<Survey>(`/api/surveys/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => apiFetch<{ ok: boolean }>(`/api/surveys/${id}`, { method: 'DELETE' }),
  },

  questions: {
    add: (
      surveyId: string,
      data: {
        type: QuestionType
        label: string
        description?: string
        required?: boolean
        config?: QuestionConfig
      },
    ) =>
      apiFetch<Question>(`/api/surveys/${surveyId}/questions`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      surveyId: string,
      questionId: string,
      data: Partial<
        Pick<Question, 'label' | 'description' | 'required'> & { config: QuestionConfig }
      >,
    ) =>
      apiFetch<Question>(`/api/surveys/${surveyId}/questions/${questionId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (surveyId: string, questionId: string) =>
      apiFetch<{ ok: boolean }>(`/api/surveys/${surveyId}/questions/${questionId}`, {
        method: 'DELETE',
      }),
    reorder: (surveyId: string, order: Array<{ id: string; order_index: number }>) =>
      apiFetch<{ ok: boolean }>(`/api/surveys/${surveyId}/questions/reorder`, {
        method: 'PATCH',
        body: JSON.stringify({ order }),
      }),
  },

  responses: {
    list: (surveyId: string) => apiFetch<SurveyResponse[]>(`/api/surveys/${surveyId}/responses`),
    summary: (surveyId: string) =>
      apiFetch<ResponseSummary>(`/api/surveys/${surveyId}/responses/summary`),
  },

  public: {
    getSurvey: (id: string) => apiFetch<PublicSurvey>(`/api/public/surveys/${id}`),
    submitResponse: (surveyId: string, answers: Array<{ question_id: string; value: string }>) =>
      apiFetch<{ responseId: string }>(`/api/public/surveys/${surveyId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      }),
  },
}
