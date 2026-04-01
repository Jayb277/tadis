import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { api, normalizeApiError } from '../services/api'
import { DEFAULT_ROUTES_BY_ROLE, STORAGE_KEYS } from '../utils/constants'

const AuthContext = createContext(null)

function safeDecodeJwt(token) {
  try {
    const [, payload] = String(token).split('.')
    if (!payload) return null
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(json)
  } catch {
    return null
  }
}

function isTokenExpired(payload) {
  if (!payload?.exp) return false
  return Date.now() >= payload.exp * 1000
}

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()

  const [token, setToken] = useState(() => localStorage.getItem(STORAGE_KEYS.token) || null)
  const [user, setUser] = useState(() => (token ? safeDecodeJwt(token) : null))
  const [isLoading, setIsLoading] = useState(true)
  const interceptorIdRef = useRef(null)

  const setSession = useCallback((nextToken) => {
    if (nextToken) {
      localStorage.setItem(STORAGE_KEYS.token, nextToken)
      setToken(nextToken)
      setUser(safeDecodeJwt(nextToken))
      return
    }
    localStorage.removeItem(STORAGE_KEYS.token)
    setToken(null)
    setUser(null)
  }, [])

  const logout = useCallback(
    (opts = {}) => {
      setSession(null)
      if (opts.redirect !== false) {
        navigate('/login', { replace: true })
      }
    },
    [navigate, setSession],
  )

  const redirectByRole = useCallback(
    (role) => {
      const path = DEFAULT_ROUTES_BY_ROLE[role] || '/login'
      navigate(path, { replace: true })
    },
    [navigate],
  )

  const login = useCallback(
    async ({ phone, password, requestedRole }) => {
      try {
        const res = await api.post('/auth/login', { phone, password, requestedRole })
        const nextToken = res.data?.data?.token
        if (!nextToken) {
          const err = new Error('Login failed: missing token')
          err.statusCode = 500
          throw err
        }
        setSession(nextToken)

        const payload = safeDecodeJwt(nextToken)
        if (payload?.role === 'citizen') {
          navigate(`/public/ward/${payload.wardNumber || 1}`, { replace: true })
        } else {
          redirectByRole(payload?.role)
        }

        return { ok: true }
      } catch (e) {
        const err = normalizeApiError(e)
        return { ok: false, error: err }
      }
    },
    [navigate, redirectByRole, setSession],
  )

  useEffect(() => {
    const payload = token ? safeDecodeJwt(token) : null
    if (payload && isTokenExpired(payload)) {
      setSession(null)
    } else {
      setUser(payload)
    }
    setIsLoading(false)
  }, [setSession, token])

  useEffect(() => {
    if (interceptorIdRef.current !== null) {
      api.interceptors.request.eject(interceptorIdRef.current)
      interceptorIdRef.current = null
    }

    interceptorIdRef.current = api.interceptors.request.use((config) => {
      const t = localStorage.getItem(STORAGE_KEYS.token)
      if (t) {
        config.headers = config.headers || {}
        config.headers.Authorization = `Bearer ${t}`
      }
      return config
    })

    const responseInterceptorId = api.interceptors.response.use(
      (r) => r,
      (error) => {
        const status = error?.response?.status
        if (status === 401) {
          const from = location.pathname + location.search
          logout({ redirect: false })
          navigate('/login', { replace: true, state: { from } })
        }
        return Promise.reject(error)
      },
    )

    return () => {
      if (interceptorIdRef.current !== null) {
        api.interceptors.request.eject(interceptorIdRef.current)
        interceptorIdRef.current = null
      }
      api.interceptors.response.eject(responseInterceptorId)
    }
  }, [location.pathname, location.search, logout, navigate, token])

  const value = useMemo(
    () => ({
      token,
      user,
      isLoading,
      isAuthenticated: Boolean(token && user),
      login,
      logout,
      setSession,
    }),
    [isLoading, login, logout, setSession, token, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}

