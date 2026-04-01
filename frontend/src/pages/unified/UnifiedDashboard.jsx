import { useEffect, useMemo, useState } from 'react'

import { useAuth } from '../../contexts/AuthContext'
import { useSocket } from '../../contexts/SocketContext'
import { api, normalizeApiError } from '../../services/api'

const severityClass = (status) => {
  if (status === 'critical') return 'bg-rose-500/20 border-rose-500/50'
  if (status === 'warning') return 'bg-amber-400/20 border-amber-400/50'
  return 'bg-emerald-500/20 border-emerald-500/50'
}

const roleLabel = (role) => {
  if (role === 'executive_engineer') return 'Executive Engineer'
  if (role === 'junior_engineer' || role === 'engineer') return 'Junior Engineer'
  if (role === 'commissioner') return 'Commissioner'
  if (role === 'admin') return 'Admin'
  return role || 'User'
}

export default function UnifiedDashboard() {
  const { user, logout } = useAuth()
  const { socket, isConnected } = useSocket()
  const [data, setData] = useState({ wards: [], alerts: [], stats: null })
  const [selectedWard, setSelectedWard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [dispatchingWard, setDispatchingWard] = useState(null)

  const isJE = user?.role === 'junior_engineer' || user?.role === 'engineer'
  const isEE = user?.role === 'executive_engineer' || user?.role === 'admin'

  const fetchData = async () => {
    setLoading(true)
    try {
      const res = await api.get('/dashboard/unified')
      const payload = res.data?.data || { wards: [], alerts: [], stats: null }
      setData(payload)
      if (!selectedWard && payload.wards.length > 0) setSelectedWard(payload.wards[0].ward)
      setError(null)
    } catch (e) {
      setError(normalizeApiError(e).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!socket) return
    const onAny = () => fetchData()
    socket.on('new_alert', onAny)
    socket.on('alert_updated', onAny)
    socket.on('sensor_update', onAny)
    socket.on('ward_stats', onAny)
    return () => {
      socket.off('new_alert', onAny)
      socket.off('alert_updated', onAny)
      socket.off('sensor_update', onAny)
      socket.off('ward_stats', onAny)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket])

  const wardRows = data.wards || []
  const activeAlerts = data.alerts || []
  const selectedWardData = useMemo(() => wardRows.find((w) => w.ward === selectedWard) || null, [selectedWard, wardRows])

  const elapsedMins = (ts) => {
    const t = new Date(ts).getTime()
    if (!Number.isFinite(t)) return '--'
    return Math.max(0, Math.floor((Date.now() - t) / 60000))
  }

  const trendArrow = (flowRate) => (Number(flowRate || 0) > 0 ? '↑' : '↓')

  const acknowledge = async (alertId) => {
    try {
      await api.post(`/alerts/${alertId}/acknowledge`)
      await fetchData()
    } catch (e) {
      setError(normalizeApiError(e).message)
    }
  }

  const resolve = async (alertId) => {
    try {
      await api.post(`/alerts/${alertId}/resolve`, { resolutionNote: 'Resolved during field action.' })
      await fetchData()
    } catch (e) {
      setError(normalizeApiError(e).message)
    }
  }

  const dispatch = async (alertId, assignedJeId) => {
    try {
      await api.post(`/alerts/${alertId}/dispatch`, {
        assignedJeId: assignedJeId || undefined,
        escalationLevel: 1,
      })
      await fetchData()
    } catch (e) {
      setError(normalizeApiError(e).message)
    }
  }

  const dispatchCriticalWard = async (ward) => {
    setDispatchingWard(ward)
    try {
      const target = activeAlerts.find((a) => Number(a.wardNumber) === Number(ward) && a.status !== 'resolved')
      if (!target) {
        setError(`No active alert found in Ward ${ward}`)
        return
      }
      await dispatch(target._id)
    } finally {
      setDispatchingWard(null)
    }
  }

  return (
    <div className="min-h-full bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1400px] px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-sm text-slate-600">TADIS Unified Dashboard</div>
            <div className="text-lg font-semibold">{roleLabel(user?.role)} • Socket {isConnected ? 'connected' : 'offline'}</div>
          </div>
          <div className="flex items-center gap-2">
            <button className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-50" onClick={fetchData}>
              Refresh
            </button>
            <button className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-50" onClick={() => logout()}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 py-4">
        {error ? <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 p-2 text-sm text-rose-700">{error}</div> : null}
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">Active: {data.stats?.totalActive ?? 0}</div>
          <div className="rounded-xl border border-rose-200 bg-white p-3 text-sm">Critical: {data.stats?.criticalCount ?? 0}</div>
          <div className="rounded-xl border border-amber-200 bg-white p-3 text-sm">Warning: {data.stats?.warningCount ?? 0}</div>
          <div className="rounded-xl border border-emerald-200 bg-white p-3 text-sm">Normal: {data.stats?.normalCount ?? 0}</div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-3 text-sm text-slate-700">Wards (1-15)</div>
            <div className="space-y-2 max-h-[70vh] overflow-auto pr-1">
              {wardRows.map((w) => (
                <button
                  key={w.ward}
                  onClick={() => setSelectedWard(w.ward)}
                  className={`w-full rounded-xl border p-3 text-left ${severityClass(w.status)} ${selectedWard === w.ward ? 'ring-2 ring-sky-500' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="font-semibold">
                      Ward {w.ward} • {w.area}
                    </div>
                    <div className="text-xs">{w.sensorsOnline ? 'Online' : 'Offline'}</div>
                  </div>
                  <div className="mt-2 text-sm">Water: {w.waterLevel} cm • Flow: {w.flowRate} L/min</div>
                  <div className="mt-1 text-xs">Active alerts: {w.activeAlertCount}</div>
                  <div className="mt-2 flex gap-2">
                    {isEE && w.status === 'critical' ? (
                      <span
                        className="rounded bg-rose-500 px-2 py-1 text-xs text-slate-950"
                        onClick={(e) => {
                          e.stopPropagation()
                          dispatchCriticalWard(w.ward)
                        }}
                      >
                        {dispatchingWard === w.ward ? 'Dispatching...' : 'Dispatch Team'}
                      </span>
                    ) : null}
                    {isJE && w.activeAlertCount > 0 ? (
                      <span className="rounded bg-sky-500 px-2 py-1 text-xs text-slate-950">Acknowledge in feed</span>
                    ) : null}
                  </div>
                </button>
              ))}
              {!loading && wardRows.length === 0 ? <div className="text-sm text-slate-500">No ward data.</div> : null}
            </div>
          </section>

          <section className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-2 text-sm text-slate-700">Live Alerts Feed</div>
            <div className="space-y-2 max-h-[50vh] overflow-auto pr-1">
              {activeAlerts.map((a) => {
                const level = Number(a?.reading?.waterLevelCm || 0)
                const progress = Math.max(0, Math.min(100, Math.round((level / 50) * 100)))
                const canAck = isJE && a.status === 'open'
                const canResolve = isJE && a.status === 'in-progress'
                const canDispatch = isEE && (a.status === 'open' || a.status === 'acknowledged')
                return (
                  <div key={a._id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">{a.title}</div>
                        <div className="text-xs text-slate-500">
                          Alert {a._id?.slice(-6)} • Ward {a.wardNumber} • {a?.sensor?.location?.address || a?.sensor?.name || 'Unknown location'}
                        </div>
                      </div>
                      <div className="text-xs">{new Date(a.createdAt).toLocaleTimeString()}</div>
                    </div>
                    <div className="mt-2 text-sm">
                      Severity: <span className="font-semibold">{a.severity}</span> • Status: <span className="font-semibold">{a.status}</span>
                    </div>
                    <div className="mt-2 h-2 rounded bg-slate-200">
                      <div className="h-2 rounded bg-sky-500" style={{ width: `${progress}%` }} />
                    </div>
                    <div className="mt-2 text-xs text-slate-600">
                      Water {level} cm • Flow {a?.reading?.flowRateLpm ?? 0} L/min {trendArrow(a?.reading?.flowRateLpm)} • {elapsedMins(a.createdAt)} min ago
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {a?.assignedJeId?.fullName ? <span className="text-xs text-slate-600">Assigned JE: {a.assignedJeId.fullName}</span> : null}
                      {canAck ? (
                        <button className="rounded bg-sky-500 px-2 py-1 text-xs text-slate-950" onClick={() => acknowledge(a._id)}>
                          Acknowledge
                        </button>
                      ) : null}
                      {canResolve ? (
                        <button className="rounded bg-emerald-500 px-2 py-1 text-xs text-slate-950" onClick={() => resolve(a._id)}>
                          Mark Resolved
                        </button>
                      ) : null}
                      {canDispatch ? (
                        <button className="rounded bg-rose-500 px-2 py-1 text-xs text-slate-950" onClick={() => dispatch(a._id)}>
                          Dispatch Team
                        </button>
                      ) : null}
                    </div>
                  </div>
                )
              })}
              {!loading && activeAlerts.length === 0 ? <div className="text-sm text-slate-500">No active alerts.</div> : null}
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm text-slate-700">Drainage Points • Ward {selectedWardData?.ward || '—'}</div>
              <div className="mt-2 space-y-2">
                {(selectedWardData?.points || []).map((p) => (
                  <div key={p.sensorId} className="rounded border border-slate-200 bg-white p-2 text-sm">
                    <div className="font-medium">{p.pointName}</div>
                    <div className="text-xs text-slate-500">{p.address}</div>
                    <div className="mt-1 text-xs">
                      Water {p.waterLevelCm} cm • Flow {p.flowRateLpm} L/min • {p.sensorStatus} • Updated {new Date(p.lastUpdated).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
                {selectedWardData?.points?.length === 0 ? <div className="text-sm text-slate-500">No drainage points for selected ward.</div> : null}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
