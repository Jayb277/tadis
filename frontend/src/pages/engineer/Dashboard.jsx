import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { api, normalizeApiError } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { useSocket } from '../../contexts/SocketContext'
import StatCard from '../../components/common/StatCard'
import MapView from '../../components/maps/MapView'
import AlertCard from '../../components/engineer/AlertCard'

const playAlertBeep = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.value = 880
    g.gain.value = 0.05
    o.connect(g)
    g.connect(ctx.destination)
    o.start()
    setTimeout(() => {
      o.stop()
      ctx.close()
    }, 250)
  } catch {
    // ignore
  }
}

const notify = async (title, body) => {
  if (!('Notification' in window)) return
  if (Notification.permission === 'default') {
    try {
      await Notification.requestPermission()
    } catch {
      return
    }
  }
  if (Notification.permission === 'granted') {
    // eslint-disable-next-line no-new
    new Notification(title, { body })
  }
}

export default function EngineerDashboard() {
  const { user, logout } = useAuth()
  const { socket, isConnected } = useSocket()

  const [alerts, setAlerts] = useState([])
  const [stats, setStats] = useState({ open: 0, inProgress: 0, critical: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const seenAlertIdsRef = useRef(new Set())

  const assignedWardLabel = useMemo(() => {
    const wards = Array.isArray(user?.assignedWards) ? user.assignedWards : []
    if (wards.length === 0) return '—'
    if (wards.length === 1) return String(wards[0])
    return `${wards.length} wards`
  }, [user?.assignedWards])

  const computeStats = useCallback((items) => {
    const s = { open: 0, inProgress: 0, critical: 0 }
    for (const a of items) {
      if (a.status === 'open') s.open += 1
      if (a.status === 'in-progress') s.inProgress += 1
      if (a.severity === 'critical') s.critical += 1
    }
    setStats(s)
  }, [])

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Preferred (if backend provides): /api/engineer/stats
      // Fallback: derive from /api/alerts/active
      const [activeAlertsRes, statsRes] = await Promise.allSettled([
        api.get('/alerts/active'),
        api.get('/engineer/stats'),
      ])

      let items = []
      if (activeAlertsRes.status === 'fulfilled') {
        items = activeAlertsRes.value.data?.data?.alerts || []
      }

      // If /engineer/stats exists, use it; otherwise compute locally
      if (statsRes.status === 'fulfilled') {
        const s = statsRes.value.data?.data
        if (s) setStats(s)
      } else {
        computeStats(items)
      }

      // Best-effort enrichment only if backend didn't populate `sensor` + `reading`.
      const enriched = await Promise.all(
        items.map(async (a) => {
          const hasMapCoords = Boolean(a?.sensor?.location?.coordinates?.lat && a?.sensor?.location?.coordinates?.lng)
          const hasReading = a?.reading?.waterLevelCm !== undefined && a?.reading?.flowRateLpm !== undefined
          if (hasMapCoords && hasReading) return a

          try {
            const sensorId = a?.sensor?.sensorId || a?.sensorId
            if (!sensorId) return a
            const sRes = await api.get(`/sensors/${sensorId}`)
            return {
              ...a,
              sensor: sRes.data?.data?.sensor || a.sensor,
              reading: a.reading || sRes.data?.data?.lastReading || a.reading,
            }
          } catch {
            return a
          }
        }),
      )

      enriched.forEach((a) => {
        if (a?._id) seenAlertIdsRef.current.add(a._id)
      })

      setAlerts(enriched)
    } catch (e) {
      setError(normalizeApiError(e).message)
    } finally {
      setLoading(false)
    }
  }, [computeStats])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!socket) return

    const upsert = (incoming) => {
      const alert = incoming?.alert || incoming
      if (!alert) return

      setAlerts((prev) => {
        const idx = prev.findIndex((a) => a._id === alert._id)
        if (idx === -1) return [alert, ...prev]
        const next = [...prev]
        next[idx] = { ...next[idx], ...alert }
        return next
      })
    }

    const onNew = (payload) => {
      const alert = payload?.alert
      if (alert?._id && !seenAlertIdsRef.current.has(alert._id)) {
        seenAlertIdsRef.current.add(alert._id)
        playAlertBeep()
        notify('New TADIS alert', `${alert.title} (Ward ${alert.wardNumber})`)
      }
      upsert(payload)
    }

    const onUpdated = (payload) => upsert(payload)

    // Support both requested event names and backend-emitted names
    socket.on('new_alert', onNew)
    socket.on('alert_updated', onUpdated)
    socket.on('alert:new', onNew)
    socket.on('alert:updated', onUpdated)

    return () => {
      socket.off('new_alert', onNew)
      socket.off('alert_updated', onUpdated)
      socket.off('alert:new', onNew)
      socket.off('alert:updated', onUpdated)
    }
  }, [socket])

  useEffect(() => {
    computeStats(alerts)
  }, [alerts, computeStats])

  const acknowledge = async (alert) => {
    try {
      const res = await api.post(`/alerts/${alert._id}/acknowledge`)
      const updated = res.data?.data?.alert
      if (updated) {
        setAlerts((prev) => prev.map((a) => (a._id === updated._id ? updated : a)))
      }
    } catch (e) {
      setError(normalizeApiError(e).message)
    }
  }

  const dispatch = async (alert, data) => {
    try {
      const res = await api.post(`/alerts/${alert._id}/dispatch`, { ...data })
      const updated = res.data?.data?.alert
      if (updated) setAlerts((prev) => prev.map((a) => (a._id === updated._id ? updated : a)))
    } catch (e) {
      setError(normalizeApiError(e).message)
    }
  }

  const resolve = async (alert, data) => {
    try {
      const res = await api.post(`/alerts/${alert._id}/resolve`, { resolutionNote: data?.notes })
      const updated = res.data?.data?.alert
      if (updated) setAlerts((prev) => prev.map((a) => (a._id === updated._id ? updated : a)))
    } catch (e) {
      setError(normalizeApiError(e).message)
    }
  }

  return (
    <div className="min-h-full bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm text-slate-600">Engineer Dashboard</div>
            <div className="text-lg font-semibold">{user?.fullName || user?.email || user?.userId}</div>
            <div className="text-xs text-slate-500">Wards: {assignedWardLabel}</div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-600">Socket: {isConnected ? 'connected' : 'offline'}</span>
            <button className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-50" onClick={() => logout()}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {error ? (
          <div className="mb-4 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard title="Open alerts" value={stats.open} icon="!" color="amber" />
          <StatCard title="In progress" value={stats.inProgress} icon="↻" color="sky" />
          <StatCard title="Critical" value={stats.critical} icon="⚠" color="rose" />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-3 text-sm text-slate-700">Live map</div>
              <div className="h-[360px] sm:h-[420px]">
                <MapView alerts={alerts} className="h-full" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm text-slate-700">Active alerts</div>
                <button
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs hover:bg-slate-50 disabled:opacity-50"
                  onClick={fetchData}
                  disabled={loading}
                >
                  {loading ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>
              <div className="max-h-[520px] space-y-3 overflow-auto pr-1">
                {alerts.length === 0 && !loading ? (
                  <div className="text-sm text-slate-500">No active alerts.</div>
                ) : null}
                {alerts.map((a) => (
                  <AlertCard key={a._id} alert={a} onAcknowledge={acknowledge} onDispatch={dispatch} onResolve={resolve} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

