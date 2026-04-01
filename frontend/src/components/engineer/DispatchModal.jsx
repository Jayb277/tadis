import { useMemo, useState } from 'react'

export default function DispatchModal({ open, onClose, onSubmit }) {
  const [teamSize, setTeamSize] = useState(3)
  const [etaMinutes, setEtaMinutes] = useState(30)
  const [submitting, setSubmitting] = useState(false)

  const canSubmit = useMemo(
    () => Number(teamSize) >= 1 && Number(teamSize) <= 10 && Number(etaMinutes) >= 5 && Number(etaMinutes) <= 120,
    [etaMinutes, teamSize],
  )

  if (!open) return null

  const submit = async () => {
    if (!canSubmit || submitting) return
    setSubmitting(true)
    try {
      await onSubmit({ teamSize: Number(teamSize), etaMinutes: Number(etaMinutes) })
      onClose?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold">Dispatch team</div>
          <button className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm hover:bg-slate-50" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="block">
            <div className="text-sm text-slate-700">Team size (1–10)</div>
            <input
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              type="number"
              min={1}
              max={10}
              value={teamSize}
              onChange={(e) => setTeamSize(e.target.value)}
            />
          </label>

          <label className="block">
            <div className="text-sm text-slate-700">ETA minutes (5–120)</div>
            <input
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              type="number"
              min={5}
              max={120}
              value={etaMinutes}
              onChange={(e) => setEtaMinutes(e.target.value)}
            />
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button className="rounded-xl border border-slate-300 bg-white px-4 py-2 hover:bg-slate-50" onClick={onClose}>
            Cancel
          </button>
          <button
            className="rounded-xl bg-amber-400 px-4 py-2 font-medium text-slate-950 disabled:opacity-50"
            onClick={submit}
            disabled={!canSubmit || submitting}
          >
            {submitting ? 'Dispatching…' : 'Dispatch'}
          </button>
        </div>
      </div>
    </div>
  )
}

