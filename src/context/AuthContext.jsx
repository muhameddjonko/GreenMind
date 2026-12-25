import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setUnauthorizedHandler } from '../lib/api'
import { useT, hasSavedLang } from '../i18n'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const { lang, setLang } = useT()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const clear = useCallback(() => setUser(null), [])
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout') } catch { /* already signed out */ }
    setUser(null)
  }, [])

  // The browser sends the httpOnly session cookie automatically; ask the server who we are.
  useEffect(() => {
    setUnauthorizedHandler(clear)
    api.get('/auth/me')
      .then((d) => {
        setUser(d.user)
        if (!hasSavedLang() && d.user.language) setLang(d.user.language)
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [clear, setLang])

  // Remember the chosen language on the account too (used for AI reflections)
  useEffect(() => {
    if (user && user.language !== lang) {
      api.patch('/account', { language: lang }).then((d) => setUser(d.user)).catch(() => {})
    }
  }, [lang, user])

  const login = useCallback(async (email, password) => {
    const d = await api.post('/auth/login', { email, password })
    setUser(d.user)
    return d.user
  }, [])

  const register = useCallback(async (data) => {
    const d = await api.post('/auth/register', { ...data, language: lang })
    setUser(d.user)
    return d.user
  }, [lang])

  const value = useMemo(() => ({ user, setUser, loading, login, register, logout }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
