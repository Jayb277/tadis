export default function StatCard({ title, value, icon, color = 'sky' }) {
  const colorMap = {
    sky: 'border-sky-200 bg-sky-50 text-slate-900',
    emerald: 'border-emerald-200 bg-emerald-50 text-slate-900',
    amber: 'border-amber-200 bg-amber-50 text-slate-900',
    rose: 'border-rose-200 bg-rose-50 text-slate-900',
    slate: 'border-slate-200 bg-white text-slate-900',
  }

  return (
    <div className={`rounded-2xl border p-4 ${colorMap[color] || colorMap.slate}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-600">{title}</div>
          <div className="mt-2 text-2xl font-semibold">{value}</div>
        </div>
        <div className="text-xl text-slate-500">{icon}</div>
      </div>
    </div>
  )
}

