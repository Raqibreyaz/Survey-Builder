import { createMiddleware } from 'hono/factory'
import { getSession, getSessionToken } from '../lib/auth'

export type UserVar = { userId: string; email: string } | null

export const authMiddleware = createMiddleware<{
  Bindings: Env
  Variables: { user: UserVar }
}>(async (c, next) => {
  const token = getSessionToken(c)
  if (!token) {
    c.set('user', null)
    return next()
  }
  const session = await getSession(c.env.SESSIONS, token)
  c.set('user', session)
  return next()
})

/**
 * Strict auth guard — returns 401 if not logged in.
 * Use after authMiddleware.
 */
export const requireAuth = createMiddleware<{
  Bindings: Env
  Variables: { user: UserVar }
}>(async (c, next) => {
  const user = c.get('user')
  if (!user) {
    return c.json({ error: 'Unauthorized' }, 401)
  }
  return next()
})
