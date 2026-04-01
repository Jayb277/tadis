import { useEffect, useMemo, useState } from 'react'
import { Bar, Line, Pie } from 'react-chartjs-2'
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  BarElement,
  ArcElement,
  Tooltip,
  Filler,
} from 'chart.js'

import { api, normalizeApiError } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import StatCard from '../../components/common/StatCard'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler)

export default function CommissionerDashboard() {
  const { user, logout } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await api.get('/commissioner/dashboard')
        setData(res.data?.data || null)
      } catch (e) {
        setError(normalizeApiError(e).message)
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [])

  const sensorStatusPie = useMemo(() => {
    const s = data?.sensors || {}
    const labels = ['active', 'inactive', 'maintenance', 'faulty']
    const values = labels.map((k) => Number(s[k] || 0))
    return {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: ['#22c55e', '#64748b', '#eab308', '#ef4444'],
          borderWidth: 0,
        },
      ],
    }
  }, [data?.sensors])

  // Mocked placeholders until a dedicated endpoint exists for response times / trends / top engineers
  const responseTimesBar = useMemo(() => {
    const labels = ['North', 'South', 'East', 'West', 'Central']
    const values = [18, 26, 14, 22, 20]
    return {
      labels,
      datasets: [
        {
          label: 'Avg response time (min)',
          data: values,
          backgroundColor: '#38bdf8',
        },
      ],
    }
  }, [])

  const trendsLine = useMemo(() => {
    const labels = Array.from({ length: 30 }, (_, i) => `D${i + 1}`)
    const alerts = labels.map(() => Math.floor(10 + Math.random() * 20))
    const readings = labels.map(() => Math.floor(200 + Math.random() * 150))
    return {
      labels,
      datasets: [
        {
          label: 'Alerts',
          data: alerts,
          yAxisID: 'y',
          borderColor: '#f97316',
          backgroundColor: 'rgba(249,115,22,0.15)',
          fill: true,
          tension: 0.35,
          pointRadius: 0,
        },
        {
          label: 'Readings',
          data: readings,
          yAxisID: 'y1',
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34,197,94,0.10)',
          fill: false,
          tension: 0.35,
          pointRadius: 0,
        },
      ],
    }
  }, [])

  const topEngineers = useMemo(
    () => [
      { name: 'Engineer A', ward: '12', resolved: 18, avgMin: 22 },
      { name: 'Engineer B', ward: '7', resolved: 16, avgMin: 25 },
      { name: 'Engineer C', ward: '4', resolved: 14, avgMin: 28 },
      { name: 'Engineer D', ward: '19', resolved: 12, avgMin: 31 },
      { name: 'Engineer E', ward: '2', resolved: 11, avgMin: 34 },
    ],
    [],
  )

  return (
    <div className="min-h-full bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm text-slate-600">Commissioner Dashboard</div>
            <div className="text-lg font-semibold">{user?.fullName || user?.email || user?.userId}</div>
          </div>
          <button className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-50" onClick={() => logout()}>
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {error ? (
          <div className="mb-4 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Sensors active" value={data?.sensors?.active ?? '—'} icon="📡" color="emerald" />
          <StatCard title="Open alerts" value={data?.alerts?.open ?? '—'} icon="!" color="amber" />
          <StatCard title="In progress" value={data?.alerts?.['in-progress'] ?? '—'} icon="↻" color="sky" />
          <StatCard title="Resolved" value={data?.alerts?.resolved ?? '—'} icon="✓" color="emerald" />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm text-slate-700">Zone-wise response times</div>
            <div className="mt-3 h-72">
              <Bar data={responseTimesBar} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true } } }} />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm text-slate-700">Sensor status</div>
            <div className="mt-3 h-72">
              <Pie data={sensorStatusPie} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-700">30-day trends</div>
          <div className="mt-3 h-80">
            <Line
              data={trendsLine}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                scales: {
                  y: { type: 'linear', position: 'left' },
                  y1: { type: 'linear', position: 'right', grid: { drawOnChartArea: false } },
                },
              }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Note: trends + response times are placeholder visuals until a dedicated stats endpoint is added.
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-700">Top engineers</div>
          <div className="mt-3 overflow-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Engineer</th>
                  <th className="py-2 pr-4">Ward</th>
                  <th className="py-2 pr-4">Resolved</th>
                  <th className="py-2 pr-4">Avg time (min)</th>
                </tr>
              </thead>
              <tbody className="text-slate-800">
                {topEngineers.map((e) => (
                  <tr key={e.name} className="border-t border-slate-200">
                    <td className="py-2 pr-4">{e.name}</td>
                    <td className="py-2 pr-4">{e.ward}</td>
                    <td className="py-2 pr-4">{e.resolved}</td>
                    <td className="py-2 pr-4">{e.avgMin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {loading ? <div className="mt-4 text-sm text-slate-500">Loading…</div> : null}
      </main>
    </div>
  )
}

