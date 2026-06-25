import { Hono } from 'hono'
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  getSession,
  getSessionToken,
  setSessionCookie,
} from '../lib/auth'
import { sendMagicLink } from '../lib/email'
import { generateId } from '../lib/id'

type HonoEnv = {
  Bindings: Env
  Variables: { user: { userId: string; email: string } | null }
}

const MAGIC_LINK_TTL = 15 * 60 // 15 minutes in seconds

export const authRoutes = new Hono<HonoEnv>()

// POST /api/auth/magic-link — request a magic link
authRoutes.post('/magic-link', async (c) => {
  const body = await c.req.json<{ email?: string }>().catch(() => ({ email: undefined }))
  const email = body.email?.trim().toLowerCase()

  if (!email?.includes('@')) {
    return c.json({ error: 'Valid email is required' }, 400)
  }

  const token = generateId('ml')
  const expiresAt = Math.floor(Date.now() / 1000) + MAGIC_LINK_TTL

  await c.env.DB.prepare(
    'INSERT INTO magic_links (token, email, expires_at, used) VALUES (?, ?, ?, 0)',
  )
    .bind(token, email, expiresAt)
    .run()

  await sendMagicLink(c.env, email, token)

  return c.json({ message: 'Check your console for the magic link (dev mode)' })
})

// GET /api/auth/verify — verify a magic link token
authRoutes.get('/verify', async (c) => {
  const token = c.req.query('token')
  if (!token) {
    return c.json({ error: 'Token is required' }, 400)
  }

  const now = Math.floor(Date.now() / 1000)

  const link = await c.env.DB.prepare(
    'SELECT * FROM magic_links WHERE token = ? AND used = 0 AND expires_at > ?',
  )
    .bind(token, now)
    .first<{ token: string; email: string; expires_at: number; used: number }>()

  if (!link) {
    return c.json({ error: 'Invalid or expired magic link' }, 400)
  }

  // Mark the link as used
  await c.env.DB.prepare('UPDATE magic_links SET used = 1 WHERE token = ?').bind(token).run()

  // Upsert the user
  const createdAt = Math.floor(Date.now() / 1000)
  const userId = generateId('usr')

  await c.env.DB.prepare(
    'INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING',
  )
    .bind(userId, link.email, createdAt)
    .run()

  const user = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?')
    .bind(link.email)
    .first<{ id: string }>()

  if (!user) {
    return c.json({ error: 'Failed to create user' }, 500)
  }

  // Create session in KV
  const sessionToken = await createSession(c.env.SESSIONS, user.id, link.email)
  setSessionCookie(c, sessionToken)

  return c.redirect(`${c.env.APP_URL}/?loggedIn=1`)
})

// POST /api/auth/logout — clear session
authRoutes.post('/logout', async (c) => {
  const token = getSessionToken(c)
  if (token) {
    await deleteSession(c.env.SESSIONS, token)
  }
  clearSessionCookie(c)
  return c.json({ ok: true })
})

// GET /api/auth/me — get current user
authRoutes.get('/me', async (c) => {
  const token = getSessionToken(c)
  if (!token) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const session = await getSession(c.env.SESSIONS, token)
  if (!session) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  return c.json({ userId: session.userId, email: session.email })
})
