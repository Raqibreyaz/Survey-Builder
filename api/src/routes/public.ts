import { Hono } from 'hono'
import { generateId } from '../lib/id'

type HonoEnv = {
  Bindings: Env
  Variables: { user: null }
}

type QuestionRow = {
  id: string
  survey_id: string
  type: string
  label: string
  description: string | null
  required: number
  order_index: number
  config: string
  created_at: number
}

type SurveyRow = {
  id: string
  owner_id: string
  title: string
  description: string | null
  primary_color: string
  logo_url: string | null
  is_active: number
  created_at: number
  updated_at: number
}

export const publicRoutes = new Hono<HonoEnv>()

// GET /api/public/surveys/:id — get active survey + questions (no owner_id)
publicRoutes.get('/surveys/:id', async (c) => {
  const { id } = c.req.param()

  const survey = await c.env.DB.prepare(
    'SELECT id, title, description, primary_color, logo_url, is_active, created_at FROM surveys WHERE id = ? AND is_active = 1',
  )
    .bind(id)
    .first<Omit<SurveyRow, 'owner_id' | 'updated_at'>>()

  if (!survey) return c.json({ error: 'Survey not found or inactive' }, 404)

  const questions = await c.env.DB.prepare(
    'SELECT id, survey_id, type, label, description, required, order_index, config FROM questions WHERE survey_id = ? ORDER BY order_index ASC',
  )
    .bind(id)
    .all<Omit<QuestionRow, 'created_at'>>()

  return c.json({ ...survey, questions: questions.results })
})

// POST /api/public/surveys/:id/respond — submit a response
publicRoutes.post('/surveys/:id/respond', async (c) => {
  const { id: surveyId } = c.req.param()

  const survey = await c.env.DB.prepare('SELECT id FROM surveys WHERE id = ? AND is_active = 1')
    .bind(surveyId)
    .first<{ id: string }>()

  if (!survey) return c.json({ error: 'Survey not found or inactive' }, 404)

  const body = await c.req.json<{
    answers?: Array<{ question_id: string; value: string }>
  }>()

  if (!Array.isArray(body.answers)) {
    return c.json({ error: 'answers array is required' }, 400)
  }

  // Validate required questions are answered
  const questions = await c.env.DB.prepare('SELECT id, required FROM questions WHERE survey_id = ?')
    .bind(surveyId)
    .all<{ id: string; required: number }>()

  const answeredIds = new Set(body.answers.map((a) => a.question_id))
  const missingRequired = questions.results
    .filter((q) => q.required === 1 && !answeredIds.has(q.id))
    .map((q) => q.id)

  if (missingRequired.length > 0) {
    return c.json({ error: 'Required questions not answered', missing: missingRequired }, 422)
  }

  const responseId = generateId('rsp')
  const respondentId = generateId('anon')
  const submittedAt = Math.floor(Date.now() / 1000)

  await c.env.DB.prepare(
    'INSERT INTO responses (id, survey_id, respondent_id, submitted_at) VALUES (?, ?, ?, ?)',
  )
    .bind(responseId, surveyId, respondentId, submittedAt)
    .run()

  // Insert all answers in a batch
  const stmts = body.answers.map((answer) => {
    const answerId = generateId('ans')
    return c.env.DB.prepare(
      'INSERT INTO answers (id, response_id, question_id, value) VALUES (?, ?, ?, ?)',
    ).bind(answerId, responseId, answer.question_id, answer.value)
  })

  if (stmts.length > 0) {
    await c.env.DB.batch(stmts)
  }

  return c.json({ responseId }, 201)
})
