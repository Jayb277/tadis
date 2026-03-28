import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="min-h-full bg-slate-950 text-slate-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-center">
        <div className="text-3xl font-semibold">404</div>
        <div className="mt-2 text-slate-300">Page not found.</div>
        <Link className="mt-4 inline-block rounded-xl bg-sky-500 px-4 py-2 font-medium text-slate-950" to="/">
          Go home
        </Link>
      </div>
    </div>
  )
}

