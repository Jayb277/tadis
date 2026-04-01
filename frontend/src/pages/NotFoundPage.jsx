import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="min-h-full bg-slate-100 text-slate-900 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg">
        <div className="text-3xl font-semibold">404</div>
        <div className="mt-2 text-slate-600">Page not found.</div>
        <Link className="mt-4 inline-block rounded-xl bg-sky-500 px-4 py-2 font-medium text-slate-950" to="/">
          Go home
        </Link>
      </div>
    </div>
  )
}

