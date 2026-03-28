import { useMemo, useState } from 'react'

import { formatDateTime } from '../../utils/formatters'
import DispatchModal from './DispatchModal'
import ResolveModal from './ResolveModal'

const severityBadge = (severity) => {
  switch (severity) {
    case 'critical':
      return 'bg-rose-500/15 text-rose-200 border-rose-500/30'
    case 'high':
      return 'bg-orange-500/15 text-orange-200 border-orange-500/30'
    case 'medium':
      return 'bg-amber-500/15 text-amber-200 border-amber-500/30'
    default:
      return 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30'
  }
}

const statusBadge = (status) => {
  switch (status) {
    case 'acknowledged':
      return 'bg-sky-500/15 text-sky-200 border-sky-500/30'
    case 'in-progress':
      return 'bg-indigo-500/15 text-indigo-200 border-indigo-500/30'
    case 'resolved':
      return 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30'
    default:
      return 'bg-slate-500/15 text-slate-200 border-slate-500/30'
  }
}

const minutesSince = (date) => {
  const t = new Date(date).getTime()
  if (Number.isNaN(t)) return null
  return Math.max(0, Math.floor((Date.now() - t) / 60000))
}

export default function AlertCard({ alert, onAcknowledge, onDispatch, onResolve }) {
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const [resolveOpen, setResolveOpen] = useState(false)

  const reading = alert?.reading || null
  const waterLevel = reading?.waterLevelCm ?? null
  const flowRate = reading?.flowRateLpm ?? null

  const elapsedMin = useMemo(() => minutesSince(alert?.createdAt || alert?.created_at), [alert?.createdAt, alert?.created_at])

  const progress = useMemo(() => {
    const level = Number(waterLevel)
    if (!Number.isFinite(level)) return 0
    return Math.max(0, Math.min(100, Math.round((level / 150) * 100)))
  }, [waterLevel])

  const canAck = alert?.status === 'open'
  const canDispatch = alert?.status === 'acknowledged' || alert?.status === 'open'
  const canResolve = alert?.status === 'in-progress' || alert?.status === 'acknowledged'

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold">{alert?.title}</div>
          <div className="mt-1 text-xs text-slate-400">
            Ward {alert?.wardNumber} • {formatDateTime(alert?.createdAt)} {elapsedMin !== null ? `• ${elapsedMin}m ago` : ''}
          </div>
        </div>
        <div className="flex gap-2">
          <span className={`text-xs rounded-full border px-2 py-1 ${severityBadge(alert?.severity)}`}>{alert?.severity}</span>
          <span className={`text-xs rounded-full border px-2 py-1 ${statusBadge(alert?.status)}`}>{alert?.status}</span>
        </div>
      </div>

      <div className="mt-3 text-sm text-slate-200">{alert?.message}</div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <div>Water level</div>
          <div>{waterLevel !== null ? `${waterLevel} cm` : '—'}</div>
        </div>
        <div className="mt-2 h-2 w-full rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full bg-sky-500" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
          <div>Flow rate</div>
          <div>{flowRate !== null ? `${flowRate} LPM` : '—'}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className="rounded-xl border border-slate-800 px-3 py-2 text-sm disabled:opacity-50"
          disabled={!canAck}
          onClick={() => onAcknowledge?.(alert)}
        >
          Acknowledge
        </button>
        <button
          className="rounded-xl bg-amber-400 px-3 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
          disabled={!canDispatch}
          onClick={() => setDispatchOpen(true)}
        >
          Dispatch
        </button>
        <button
          className="rounded-xl bg-emerald-400 px-3 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
          disabled={!canResolve}
          onClick={() => setResolveOpen(true)}
        >
          Resolve
        </button>
      </div>

      <DispatchModal
        open={dispatchOpen}
        onClose={() => setDispatchOpen(false)}
        onSubmit={async (data) => onDispatch?.(alert, data)}
      />
      <ResolveModal
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        onSubmit={async (data) => onResolve?.(alert, data)}
      />
    </div>
  )
}

