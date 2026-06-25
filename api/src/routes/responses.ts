import { Hono } from 'hono'
import type { UserVar } from '../middleware/auth'

type HonoEnv = {
  Bindings: Env
  Variables: { user: UserVar }
}

type ResponseRow = {
  id: string
  survey_id: string
  respondent_id: string
  submitted_at: number
}

type AnswerRow = {
  id: string
  response_id: string
  question_id: string
  value: string
  question_label: string
  question_type: string
}

export const responsesRoutes = new Hono<HonoEnv>()

// GET /api/surveys/:surveyId/responses/summary — per-question aggregates (register before /responses)
responsesRoutes.get('/:surveyId/responses/summary', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { surveyId } = c.req.param()

  const survey = await c.env.DB.prepare('SELECT id FROM surveys WHERE id = ? AND owner_id = ?')
    .bind(surveyId, user.userId)
    .first<{ id: string }>()

  if (!survey) return c.json({ error: 'Survey not found' }, 404)

  const totalResponses = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM responses WHERE survey_id = ?',
  )
    .bind(surveyId)
    .first<{ count: number }>()

  const questions = await c.env.DB.prepare(
    'SELECT * FROM questions WHERE survey_id = ? ORDER BY order_index ASC',
  )
    .bind(surveyId)
    .all<{ id: string; type: string; label: string; config: string }>()

  const summaries = await Promise.all(
    questions.results.map(async (q) => {
      if (q.type === 'rating') {
        const stats = await c.env.DB.prepare(
          `SELECT 
            AVG(CAST(a.value AS REAL)) as avg,
            MIN(CAST(a.value AS INTEGER)) as min,
            MAX(CAST(a.value AS INTEGER)) as max,
            COUNT(*) as count
           FROM answers a
           JOIN responses r ON r.id = a.response_id
           WHERE a.question_id = ? AND r.survey_id = ?`,
        )
          .bind(q.id, surveyId)
          .first<{ avg: number; min: number; max: number; count: number }>()

        return {
          question_id: q.id,
          type: q.type,
          label: q.label,
          stats: stats ?? { avg: 0, min: 0, max: 0, count: 0 },
        }
      }

      if (q.type === 'multiple_choice' || q.type === 'single_select') {
        const answers = await c.env.DB.prepare(
          `SELECT a.value FROM answers a
           JOIN responses r ON r.id = a.response_id
           WHERE a.question_id = ? AND r.survey_id = ?`,
        )
          .bind(q.id, surveyId)
          .all<{ value: string }>()

        // Count occurrences of each option (value may be JSON array for multi-select)
        const optionCounts: Record<string, number> = {}
        for (const row of answers.results) {
          let values: string[]
          try {
            const parsed = JSON.parse(row.value)
            values = Array.isArray(parsed) ? parsed : [row.value]
          } catch {
            values = [row.value]
          }
          for (const v of values) {
            optionCounts[v] = (optionCounts[v] ?? 0) + 1
          }
        }

        return {
          question_id: q.id,
          type: q.type,
          label: q.label,
          stats: { option_counts: optionCounts, count: answers.results.length },
        }
      }

      // Text questions: just count responses
      const count = await c.env.DB.prepare(
        `SELECT COUNT(*) as count FROM answers a
         JOIN responses r ON r.id = a.response_id
         WHERE a.question_id = ? AND r.survey_id = ?`,
      )
        .bind(q.id, surveyId)
        .first<{ count: number }>()

      return {
        question_id: q.id,
        type: q.type,
        label: q.label,
        stats: { count: count?.count ?? 0 },
      }
    }),
  )

  return c.json({
    total_responses: totalResponses?.count ?? 0,
    questions: summaries,
  })
})

// GET /api/surveys/:surveyId/responses — all responses with answers
responsesRoutes.get('/:surveyId/responses', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'Unauthorized' }, 401)

  const { surveyId } = c.req.param()

  const survey = await c.env.DB.prepare('SELECT id FROM surveys WHERE id = ? AND owner_id = ?')
    .bind(surveyId, user.userId)
    .first<{ id: string }>()

  if (!survey) return c.json({ error: 'Survey not found' }, 404)

  const responses = await c.env.DB.prepare(
    'SELECT * FROM responses WHERE survey_id = ? ORDER BY submitted_at DESC',
  )
    .bind(surveyId)
    .all<ResponseRow>()

  // Fetch all answers for these responses in one query
  const responseIds = responses.results.map((r) => r.id)
  if (responseIds.length === 0) {
    return c.json([])
  }

  const placeholders = responseIds.map(() => '?').join(',')
  const answers = await c.env.DB.prepare(
    `SELECT a.*, q.label as question_label, q.type as question_type
     FROM answers a
     JOIN questions q ON q.id = a.question_id
     WHERE a.response_id IN (${placeholders})`,
  )
    .bind(...responseIds)
    .all<AnswerRow>()

  // Group answers by response_id
  const answersByResponse = new Map<string, AnswerRow[]>()
  for (const answer of answers.results) {
    const existing = answersByResponse.get(answer.response_id) ?? []
    existing.push(answer)
    answersByResponse.set(answer.response_id, existing)
  }

  const result = responses.results.map((r) => ({
    ...r,
    answers: answersByResponse.get(r.id) ?? [],
  }))

  return c.json(result)
})
