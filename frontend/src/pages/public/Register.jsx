import { useMemo, useState } from 'react'

import { api, normalizeApiError } from '../../services/api'

export default function Register() {
  const [step, setStep] = useState('register') // register | verify
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    address: '',
    wardNumber: 1,
  })
  const [otp, setOtp] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [otpDebug, setOtpDebug] = useState(null)

  const canRegister = useMemo(() => {
    return (
      form.fullName.trim().length >= 3 &&
      form.email.includes('@') &&
      form.password.length >= 8 &&
      form.address.trim().length >= 3 &&
      Number(form.wardNumber) >= 1
    )
  }, [form])

  const canVerify = useMemo(() => otp.trim().length >= 4, [otp])

  const onRegister = async (e) => {
    e.preventDefault()
    if (!canRegister || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await api.post('/citizen/register', {
        ...form,
        wardNumber: Number(form.wardNumber),
      })
      const dbg = res.data?.data?.otp
      if (dbg) setOtpDebug(dbg)
      setStep('verify')
    } catch (err) {
      setError(normalizeApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  const onVerify = async (e) => {
    e.preventDefault()
    if (!canVerify || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      await api.post('/citizen/verify', {
        email: form.email,
        phone: form.phone || undefined,
        otp: otp.trim(),
      })
      setStep('done')
    } catch (err) {
      setError(normalizeApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-full bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-3xl px-4 py-4">
          <div className="text-sm text-slate-300">Citizen Registration</div>
          <div className="text-lg font-semibold">Register and verify OTP</div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
          {error ? (
            <div className="mb-4 rounded-2xl border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</div>
          ) : null}

          {step === 'register' ? (
            <form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={onRegister}>
              <label className="block sm:col-span-2">
                <div className="text-sm text-slate-200">Full name</div>
                <input
                  className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
                  value={form.fullName}
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                />
              </label>

              <label className="block">
                <div className="text-sm text-slate-200">Email</div>
                <input
                  className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </label>

              <label className="block">
                <div className="text-sm text-slate-200">Phone (optional)</div>
                <input
                  className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </label>

              <label className="block">
                <div className="text-sm text-slate-200">Password</div>
                <input
                  className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </label>

              <label className="block">
                <div className="text-sm text-slate-200">Ward</div>
                <input
                  className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
                  type="number"
                  min={1}
                  max={999}
                  value={form.wardNumber}
                  onChange={(e) => setForm((f) => ({ ...f, wardNumber: e.target.value }))}
                />
              </label>

              <label className="block sm:col-span-2">
                <div className="text-sm text-slate-200">Address</div>
                <textarea
                  className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2 min-h-20"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                />
              </label>

              <div className="sm:col-span-2 flex justify-end">
                <button
                  className="rounded-xl bg-sky-500 px-4 py-2 font-medium text-slate-950 disabled:opacity-50"
                  type="submit"
                  disabled={!canRegister || submitting}
                >
                  {submitting ? 'Submitting…' : 'Register'}
                </button>
              </div>
            </form>
          ) : null}

          {step === 'verify' ? (
            <form className="space-y-4" onSubmit={onVerify}>
              <div className="text-sm text-slate-300">
                Enter the OTP sent to your phone/email. {otpDebug ? <span className="text-slate-200">Dev OTP: {otpDebug}</span> : null}
              </div>
              <label className="block">
                <div className="text-sm text-slate-200">OTP</div>
                <input
                  className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
              </label>
              <div className="flex justify-end">
                <button
                  className="rounded-xl bg-emerald-400 px-4 py-2 font-medium text-slate-950 disabled:opacity-50"
                  type="submit"
                  disabled={!canVerify || submitting}
                >
                  {submitting ? 'Verifying…' : 'Verify'}
                </button>
              </div>
            </form>
          ) : null}

          {step === 'done' ? (
            <div className="text-slate-200">
              <div className="text-lg font-semibold">Verified</div>
              <div className="mt-2 text-sm text-slate-300">Your account is verified. You can now login from the login page.</div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  )
}

