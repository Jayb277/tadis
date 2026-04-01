export const STORAGE_KEYS = {
  token: 'tadis:token',
}

export const ROLES = {
  citizen: 'citizen',
  junior_engineer: 'junior_engineer',
  executive_engineer: 'executive_engineer',
  engineer: 'engineer',
  commissioner: 'commissioner',
  admin: 'admin',
}

export const DEFAULT_ROUTES_BY_ROLE = {
  [ROLES.citizen]: '/public/ward/1',
  [ROLES.junior_engineer]: '/dashboard',
  [ROLES.executive_engineer]: '/dashboard',
  [ROLES.engineer]: '/dashboard',
  [ROLES.commissioner]: '/dashboard',
  [ROLES.admin]: '/dashboard',
}

// Default same-origin `/api` (Vite dev proxy or Express serving dist). Override with VITE_API_BASE_URL if needed.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

/** Prefer current origin so dev proxy and production single-host deploys work without CORS. */
export function getSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL
  if (typeof window !== 'undefined') return window.location.origin
  return 'http://127.0.0.1:5000'
}

