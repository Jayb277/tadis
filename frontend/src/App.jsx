import { Navigate, Route, Routes } from 'react-router-dom'

import { useAuth } from './contexts/AuthContext'
import { SocketProvider } from './contexts/SocketContext'

import Login from './pages/auth/Login'
import EngineerDashboard from './pages/engineer/Dashboard'
import CommissionerDashboard from './pages/commissioner/Dashboard'
import WardStatus from './pages/public/WardStatus'
import Register from './pages/public/Register'
import NotFoundPage from './pages/NotFoundPage'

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
      ? '/commissioner'
      : user?.role === 'admin' || user?.role === 'engineer'
        ? '/engineer'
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

