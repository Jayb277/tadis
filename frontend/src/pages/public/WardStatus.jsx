import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'

import { api, normalizeApiError } from '../../services/api'

const statusColor = (severity) => {
  switch (severity) {
    case 'critical':
      return 'bg-rose-500'
    case 'high':
      return 'bg-orange-500'
    case 'medium':
      return 'bg-amber-400'
    default:
      return 'bg-emerald-500'
  }
}

export default function WardStatus() {
  const params = useParams()
  const paramWard = Number(params.ward)
  const [ward, setWard] = useState(Number.isFinite(paramWard) && paramWard > 0 ? paramWard : 1)
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const worstSeverity = useMemo(() => {
    const order = { critical: 4, high: 3, medium: 2, low: 1 }
    return alerts.reduce((acc, a) => {
      const s = a?.severity || 'low'
      if (!acc) return s
      return order[s] > order[acc] ? s : acc
    }, null)
  }, [alerts])

  useEffect(() => {
    if (Number.isFinite(paramWard) && paramWard > 0 && paramWard !== ward) {
      setWard(paramWard)
    }
  }, [paramWard, ward])

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await api.get(`/alerts/ward/${ward}`)
        setAlerts(res.data?.data?.alerts || [])
      } catch (e) {
        setError(normalizeApiError(e).message)
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [ward])

  return (
    <div className="min-h-full bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-4">
          <div className="text-sm text-slate-600">Public Ward Status</div>
          <div className="text-lg font-semibold">Live alerts by ward</div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <label className="block">
              <div className="text-sm text-slate-700">Ward</div>
              <input
                className="mt-1 w-44 rounded-xl border border-slate-300 bg-white px-3 py-2"
                type="number"
                min={1}
                max={999}
                value={ward}
                onChange={(e) => setWard(Number(e.target.value))}
              />
            </label>

            <div className="flex items-center gap-2">
              <div className="text-sm text-slate-600">Status</div>
              <div className={`h-3 w-3 rounded-full ${worstSeverity ? statusColor(worstSeverity) : 'bg-slate-600'}`} />
              <div className="text-sm">{worstSeverity || 'no alerts'}</div>
            </div>
          </div>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
          ) : null}

          <div className="mt-4 space-y-3">
            {loading ? <div className="text-sm text-slate-500">Loading…</div> : null}
            {!loading && alerts.length === 0 ? <div className="text-sm text-slate-500">No active alerts.</div> : null}
            {alerts.map((a) => (
              <div key={a._id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{a.title}</div>
                    <div className="mt-1 text-sm text-slate-700">{a.message}</div>
                  </div>
                  <span className="rounded-full border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700">{a.severity}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}

