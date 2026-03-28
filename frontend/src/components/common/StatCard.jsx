export default function StatCard({ title, value, icon, color = 'sky' }) {
  const colorMap = {
    sky: 'border-sky-500/40 bg-sky-500/10 text-sky-200',
    emerald: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    amber: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
    rose: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
    slate: 'border-slate-700 bg-slate-900/30 text-slate-100',
  }

  return (
    <div className={`rounded-2xl border p-4 ${colorMap[color] || colorMap.slate}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider opacity-80">{title}</div>
          <div className="mt-2 text-2xl font-semibold">{value}</div>
        </div>
        <div className="text-xl opacity-80">{icon}</div>
      </div>
    </div>
  )
}

