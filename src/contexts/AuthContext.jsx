import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api, json } from '../lib/api.js'
import { useToast } from './ToastContext.jsx'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const { notify } = useToast()

  useEffect(() => {
    api('/auth/me')
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch((error) => {
        setUser(null)
        if (error.status !== 401) notify(error.message, 'error')
      })
      .finally(() => setLoading(false))
  }, [notify])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', user?.theme === 'dark')
  }, [user?.theme])

  const value = useMemo(() => ({
    user,
    loading,
    async login(credentials) {
      const result = await api('/auth/login', json('POST', credentials))
      setUser(result.user)
    },
    async register(details) {
      const result = await api('/auth/register', json('POST', details))
      setUser(result.user)
    },
    async logout() {
      await api('/auth/logout', { method: 'POST' })
      setUser(null)
    },
    updateUser(nextUser) {
      setUser(nextUser)
    },
  }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe utilizarse dentro de AuthProvider.')
  return context
}
