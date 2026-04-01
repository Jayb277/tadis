import { Navigate, Route, Routes } from 'react-router-dom'

import { useAuth } from './contexts/AuthContext'
import { SocketProvider } from './contexts/SocketContext'

import Login from './pages/auth/Login'
import EngineerDashboard from './pages/engineer/Dashboard'
import CommissionerDashboard from './pages/commissioner/Dashboard'
import WardStatus from './pages/public/WardStatus'
import Register from './pages/public/Register'
import NotFoundPage from './pages/NotFoundPage'
import UnifiedDashboard from './pages/unified/UnifiedDashboard'

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user, isLoading } = useAuth()

  if (isLoading) return null
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (allowedRoles && !allowedRoles.includes(user?.role)) return <Navigate to="/" replace />

  return <SocketProvider>{children}</SocketProvider>
}

export default function App() {
  const { user, isAuthenticated, isLoading } = useAuth()

  const home = !isAuthenticated
    ? '/login'
    : user?.role === 'commissioner'
      ? '/dashboard'
      : user?.role === 'admin' || user?.role === 'engineer'
        ? '/dashboard'
        : user?.role === 'junior_engineer' || user?.role === 'executive_engineer'
          ? '/dashboard'
        : user?.role === 'citizen'
          ? `/public/ward/${user?.wardNumber || 1}`
          : '/login'

  if (isLoading) return null

  return (
    <Routes>
      <Route path="/" element={<Navigate to={home} replace />} />
      <Route path="/login" element={<Login />} />

      <Route path="/public/register" element={<Register />} />
      <Route path="/public/ward/:ward" element={<WardStatus />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute allowedRoles={['junior_engineer', 'executive_engineer', 'engineer', 'commissioner', 'admin']}>
            <UnifiedDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/engineer"
        element={
          <ProtectedRoute allowedRoles={['engineer', 'admin', 'commissioner']}>
            <EngineerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/commissioner"
        element={
          <ProtectedRoute allowedRoles={['commissioner', 'admin']}>
            <CommissionerDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

