import { useMemo, useState } from 'react'

export default function ResolveModal({ open, onClose, onSubmit }) {
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const canSubmit = useMemo(() => notes.trim().length >= 3, [notes])

  if (!open) return null

  const submit = async () => {
    if (!canSubmit || submitting) return
    setSubmitting(true)
    try {
      await onSubmit({ notes: notes.trim(), photo })
      onClose?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold">Resolve alert</div>
          <button className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm hover:bg-slate-50" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="block">
            <div className="text-sm text-slate-700">Resolution notes</div>
            <textarea
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 min-h-24"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What was done? Any follow-ups?"
            />
          </label>

          <label className="block">
            <div className="text-sm text-slate-700">Optional photo</div>
            <input
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
            />
            <div className="mt-1 text-xs text-slate-500">Upload is optional (stored client-side unless backend supports it).</div>
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button className="rounded-xl border border-slate-300 bg-white px-4 py-2 hover:bg-slate-50" onClick={onClose}>
            Cancel
          </button>
          <button
            className="rounded-xl bg-emerald-400 px-4 py-2 font-medium text-slate-950 disabled:opacity-50"
            onClick={submit}
            disabled={!canSubmit || submitting}
          >
            {submitting ? 'Resolving…' : 'Resolve'}
          </button>
        </div>
      </div>
    </div>
  )
}

