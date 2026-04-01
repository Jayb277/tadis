import { useState } from 'react'

import { useAuth } from '../../contexts/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [requestedRole, setRequestedRole] = useState('junior_engineer')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    const trimmed = phone.trim()
    if (trimmed.length < 7) {
      setError('Phone must be at least 7 characters (include country code if you use one).')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setSubmitting(true)
    setError(null)
    const result = await login({ phone: trimmed, password, requestedRole })
    if (!result.ok) {
      setError(result.error?.message || 'Login failed')
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-full bg-slate-100 text-slate-900 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
        <h1 className="text-2xl font-semibold text-slate-900">TADIS Login</h1>
        <p className="mt-1 text-sm text-slate-600">Sign in with your phone and password.</p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <p className="text-xs text-slate-500">
            Use the phone number on your account. Password must be at least 8 characters.
          </p>
          <label className="block">
            <span className="text-sm text-slate-700">Role</span>
            <select
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 outline-none focus:border-sky-500"
              value={requestedRole}
              onChange={(e) => setRequestedRole(e.target.value)}
            >
              <option value="junior_engineer">Junior Engineer</option>
              <option value="executive_engineer">Executive Engineer</option>
              <option value="commissioner">Commissioner (read-only)</option>
            </select>
          </label>

          <label className="block">
            <span className="text-sm text-slate-700">Phone</span>
            <input
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 outline-none focus:border-sky-500"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91..."
              autoComplete="tel"
            />
          </label>

          <label className="block">
            <span className="text-sm text-slate-700">Password</span>
            <input
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 outline-none focus:border-sky-500"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>

          {error ? (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
          ) : null}

          <button
            className="w-full rounded-xl bg-sky-500 px-4 py-2 font-medium text-slate-950 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-sky-400"
            type="submit"
            disabled={submitting}
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}

