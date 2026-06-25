import { Hono } from 'hono'
import { generateId } from '../lib/id'
import type { UserVar } from '../middleware/auth'

type HonoEnv = {
  Bindings: Env
  Variables: { user: UserVar }
}

type QuestionType = 'short_text' | 'long_text' | 'multiple_choice' | 'rating' | 'single_select'

export const questionsRoutes = new Hono<HonoEnv>()

async function verifySurveyOwnership(
  db: D1Database,
  surveyId: string,
  userId: string,
): Promise<boolean> {
  const survey = await db
    .prepare('SELECT id FROM surveys WHERE id = ? AND owner_id = ?')
    .bind(surveyId, userId)
    .first<{ id: string }>()
  return !!survey
}

// POST /api/surveys/:surveyId/questions — add a question
questionsRoutes.post('/:surveyId/questions', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { surveyId } = c.req.param()
  const owned = await verifySurveyOwnership(c.env.DB, surveyId, user.userId)
  if (!owned) return c.json({ error: 'Survey not found' }, 404)

  const body = await c.req.json<{
    type?: QuestionType
    label?: string
    description?: string
    required?: boolean
    config?: Record<string, unknown>
  }>()

  if (!body.type || !body.label?.trim()) {
    return c.json({ error: 'type and label are required' }, 400)
  }

  const validTypes: QuestionType[] = [
    'short_text',
    'long_text',
    'multiple_choice',
    'rating',
    'single_select',
  ]
  if (!validTypes.includes(body.type)) {
    return c.json({ error: 'Invalid question type' }, 400)
  }

  // Get max order_index
  const maxResult = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(order_index), -1) as max_idx FROM questions WHERE survey_id = ?',
  )
    .bind(surveyId)
    .first<{ max_idx: number }>()

  const orderIndex = (maxResult?.max_idx ?? -1) + 1
  const id = generateId('qst')
  const now = Math.floor(Date.now() / 1000)

  await c.env.DB.prepare(
    `INSERT INTO questions (id, survey_id, type, label, description, required, order_index, config, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      surveyId,
      body.type,
      body.label.trim(),
      body.description ?? null,
      body.required ? 1 : 0,
      orderIndex,
      JSON.stringify(body.config ?? {}),
      now,
    )
    .run()

  const question = await c.env.DB.prepare('SELECT * FROM questions WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>()

  return c.json(question, 201)
})

// PUT /api/surveys/:surveyId/questions/:id — update a question
questionsRoutes.put('/:surveyId/questions/:id', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { surveyId, id } = c.req.param()
  const owned = await verifySurveyOwnership(c.env.DB, surveyId, user.userId)
  if (!owned) return c.json({ error: 'Survey not found' }, 404)

  const body = await c.req.json<{
    label?: string
    description?: string
    required?: boolean
    config?: Record<string, unknown>
  }>()

  await c.env.DB.prepare(
    `UPDATE questions SET
      label = COALESCE(?, label),
      description = COALESCE(?, description),
      required = COALESCE(?, required),
      config = COALESCE(?, config)
     WHERE id = ? AND survey_id = ?`,
  )
    .bind(
      body.label ?? null,
      body.description ?? null,
      body.required != null ? (body.required ? 1 : 0) : null,
      body.config ? JSON.stringify(body.config) : null,
      id,
      surveyId,
    )
    .run()

  const question = await c.env.DB.prepare('SELECT * FROM questions WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>()

  if (!question) return c.json({ error: 'Question not found' }, 404)
  return c.json(question)
})

// DELETE /api/surveys/:surveyId/questions/:id — delete and re-index
questionsRoutes.delete('/:surveyId/questions/:id', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { surveyId, id } = c.req.param()
  const owned = await verifySurveyOwnership(c.env.DB, surveyId, user.userId)
  if (!owned) return c.json({ error: 'Survey not found' }, 404)

  await c.env.DB.prepare('DELETE FROM questions WHERE id = ? AND survey_id = ?')
    .bind(id, surveyId)
    .run()

  // Re-index remaining questions
  const remaining = await c.env.DB.prepare(
    'SELECT id FROM questions WHERE survey_id = ? ORDER BY order_index ASC',
  )
    .bind(surveyId)
    .all<{ id: string }>()

  const stmts = remaining.results.map((q, idx) =>
    c.env.DB.prepare('UPDATE questions SET order_index = ? WHERE id = ?').bind(idx, q.id),
  )

  if (stmts.length > 0) {
    await c.env.DB.batch(stmts)
  }

  return c.json({ ok: true })
})

// PATCH /api/surveys/:surveyId/questions/reorder — batch update order_index
questionsRoutes.patch('/:surveyId/questions/reorder', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { surveyId } = c.req.param()
  const owned = await verifySurveyOwnership(c.env.DB, surveyId, user.userId)
  if (!owned) return c.json({ error: 'Survey not found' }, 404)

  const body = await c.req.json<{ order?: Array<{ id: string; order_index: number }> }>()

  if (!Array.isArray(body.order)) {
    return c.json({ error: 'order array is required' }, 400)
  }

  const stmts = body.order.map(({ id, order_index }) =>
    c.env.DB.prepare('UPDATE questions SET order_index = ? WHERE id = ? AND survey_id = ?').bind(
      order_index,
      id,
      surveyId,
    ),
  )

  if (stmts.length > 0) {
    await c.env.DB.batch(stmts)
  }

  return c.json({ ok: true })
})
