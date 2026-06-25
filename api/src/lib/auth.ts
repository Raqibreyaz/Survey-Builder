import type { Context } from 'hono'
import { generateId } from './id'

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60 // 7 days
const SESSION_PREFIX = 'session:'

interface SessionData {
  userId: string
  email: string
  createdAt: number
}

export async function createSession(
  kv: KVNamespace,
  userId: string,
  email: string,
): Promise<string> {
  const token = generateId('sess')
  const data: SessionData = { userId, email, createdAt: Date.now() }
  await kv.put(`${SESSION_PREFIX}${token}`, JSON.stringify(data), {
    expirationTtl: SESSION_TTL_SECONDS,
  })
  return token
}

export async function getSession(
  kv: KVNamespace,
  token: string,
): Promise<{ userId: string; email: string } | null> {
  const raw = await kv.get(`${SESSION_PREFIX}${token}`)
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as SessionData
    return { userId: data.userId, email: data.email }
  } catch {
    return null
  }
}

export async function deleteSession(kv: KVNamespace, token: string): Promise<void> {
  await kv.delete(`${SESSION_PREFIX}${token}`)
}

export function setSessionCookie(c: Context, token: string): void {
  const maxAge = SESSION_TTL_SECONDS
  c.header('Set-Cookie', `session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`)
}

export function clearSessionCookie(c: Context): void {
  c.header('Set-Cookie', 'session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0')
}

export function getSessionToken(c: Context): string | null {
  const cookieHeader = c.req.header('Cookie') ?? ''
  const match = cookieHeader.match(/(?:^|;\s*)session=([^;]+)/)
  return match?.[1] ?? null
}
