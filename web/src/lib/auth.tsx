import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'

interface User {
  userId: string
  email: string
}

interface AuthState {
  user: User | null
  isLoading: boolean
}

interface AuthContextValue extends AuthState {
  login: (email: string) => Promise<void>
  logout: () => Promise<void>
  refetch: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, isLoading: true })

  const fetchMe = useCallback(async () => {
    try {
      const user = await api.auth.me()
      setState({ user, isLoading: false })
    } catch {
      setState({ user: null, isLoading: false })
    }
  }, [])

  useEffect(() => {
    fetchMe()
  }, [fetchMe])

  const login = useCallback(async (email: string) => {
    await api.auth.sendMagicLink(email)
  }, [])

  const logout = useCallback(async () => {
    await api.auth.logout()
    setState({ user: null, isLoading: false })
  }, [])

  return (
    <AuthContext.Provider value={{ ...state, login, logout, refetch: fetchMe }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
