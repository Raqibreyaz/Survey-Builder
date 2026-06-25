import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { prettyJSON } from 'hono/pretty-json'
import { authMiddleware } from './middleware/auth'
import { authRoutes } from './routes/auth'
import { publicRoutes } from './routes/public'
import { questionsRoutes } from './routes/questions'
import { responsesRoutes } from './routes/responses'
import { surveysRoutes } from './routes/surveys'

type HonoEnv = {
  Bindings: Env
  Variables: { user: { userId: string; email: string } | null }
}

const app = new Hono<HonoEnv>()

// Global middleware
app.use('*', logger())
app.use(
  '*',
  cors({
    origin: ['http://localhost:5173'],
    credentials: true,
  }),
)
app.use('*', prettyJSON())

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: Date.now() }))

// Auth routes (no auth required)
app.route('/api/auth', authRoutes)

// Public routes (no auth required)
app.route('/api/public', publicRoutes)

// Protected routes — attach auth middleware first
app.use('/api/surveys/*', authMiddleware)
app.route('/api/surveys', surveysRoutes)
app.route('/api/surveys', questionsRoutes)
app.route('/api/surveys', responsesRoutes)

// 404 handler
app.notFound((c) => c.json({ error: 'Not found' }, 404))

// Error handler
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Internal server error' }, 500)
})

export default app
