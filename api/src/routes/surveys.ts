import { Hono } from 'hono'
import { generateId } from '../lib/id'
import type { UserVar } from '../middleware/auth'

type HonoEnv = {
  Bindings: Env
  Variables: { user: UserVar }
}

export const surveysRoutes = new Hono<HonoEnv>()

// GET /api/surveys — list all surveys for current user
surveysRoutes.get('/', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const surveys = await c.env.DB.prepare(
    `SELECT s.*, 
      (SELECT COUNT(*) FROM responses r WHERE r.survey_id = s.id) as response_count
     FROM surveys s 
     WHERE s.owner_id = ? 
     ORDER BY s.created_at DESC`,
  )
    .bind(user.userId)
    .all<Record<string, unknown>>()

  return c.json(surveys.results)
})

// POST /api/surveys — create a new survey
surveysRoutes.post('/', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const body = await c.req.json<{
    title?: string
    description?: string
    primary_color?: string
    logo_url?: string
  }>()

  if (!body.title?.trim()) {
    return c.json({ error: 'Title is required' }, 400)
  }

  const id = generateId('srv')
  const now = Math.floor(Date.now() / 1000)

  await c.env.DB.prepare(
    `INSERT INTO surveys (id, owner_id, title, description, primary_color, logo_url, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  )
    .bind(
      id,
      user.userId,
      body.title.trim(),
      body.description ?? null,
      body.primary_color ?? '#3B82F6',
      body.logo_url ?? null,
      now,
      now,
    )
    .run()

  const survey = await c.env.DB.prepare('SELECT * FROM surveys WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>()

  return c.json(survey, 201)
})

// GET /api/surveys/:id — get survey with questions
surveysRoutes.get('/:id', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { id } = c.req.param()

  const survey = await c.env.DB.prepare('SELECT * FROM surveys WHERE id = ? AND owner_id = ?')
    .bind(id, user.userId)
    .first<Record<string, unknown>>()

  if (!survey) return c.json({ error: 'Survey not found' }, 404)

  const questions = await c.env.DB.prepare(
    'SELECT * FROM questions WHERE survey_id = ? ORDER BY order_index ASC',
  )
    .bind(id)
    .all<Record<string, unknown>>()

  return c.json({ ...survey, questions: questions.results })
})

// PUT /api/surveys/:id — update survey fields
surveysRoutes.put('/:id', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { id } = c.req.param()

  const existing = await c.env.DB.prepare('SELECT id FROM surveys WHERE id = ? AND owner_id = ?')
    .bind(id, user.userId)
    .first<{ id: string }>()

  if (!existing) return c.json({ error: 'Survey not found' }, 404)

  const body = await c.req.json<{
    title?: string
    description?: string
    primary_color?: string
    logo_url?: string
    is_active?: boolean
  }>()

  const now = Math.floor(Date.now() / 1000)

  await c.env.DB.prepare(
    `UPDATE surveys SET
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      primary_color = COALESCE(?, primary_color),
      logo_url = COALESCE(?, logo_url),
      is_active = COALESCE(?, is_active),
      updated_at = ?
     WHERE id = ? AND owner_id = ?`,
  )
    .bind(
      body.title ?? null,
      body.description ?? null,
      body.primary_color ?? null,
      body.logo_url ?? null,
      body.is_active != null ? (body.is_active ? 1 : 0) : null,
      now,
      id,
      user.userId,
    )
    .run()

  const survey = await c.env.DB.prepare('SELECT * FROM surveys WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>()

  return c.json(survey)
})

// DELETE /api/surveys/:id — delete survey (cascade handled by FK)
surveysRoutes.delete('/:id', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { id } = c.req.param()

  const existing = await c.env.DB.prepare('SELECT id FROM surveys WHERE id = ? AND owner_id = ?')
    .bind(id, user.userId)
    .first<{ id: string }>()

  if (!existing) return c.json({ error: 'Survey not found' }, 404)

  await c.env.DB.prepare('DELETE FROM surveys WHERE id = ? AND owner_id = ?')
    .bind(id, user.userId)
    .run()

  return c.json({ ok: true })
})
