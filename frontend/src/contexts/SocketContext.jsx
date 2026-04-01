import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io as createSocket } from 'socket.io-client'

import { getSocketUrl } from '../utils/constants'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const { isAuthenticated, user } = useAuth()
  const socketRef = useRef(null)
  const [isConnected, setIsConnected] = useState(false)
  const [lastError, setLastError] = useState(null)

  useEffect(() => {
    if (!isAuthenticated || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
      }
      setIsConnected(false)
      setLastError(null)
      return
    }

    const socket = createSocket(getSocketUrl(), {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    })

    socketRef.current = socket

    const onConnect = () => {
      setIsConnected(true)
      setLastError(null)

      // Auto-join ward room(s) (backend supports "join:ward")
      if (user.role === 'citizen' && user.wardNumber) {
        socket.emit('join:ward', user.wardNumber)
      }

      if (
        (user.role === 'engineer' ||
          user.role === 'junior_engineer' ||
          user.role === 'executive_engineer' ||
          user.role === 'admin' ||
          user.role === 'commissioner') &&
        Array.isArray(user.assignedWards)
      ) {
        user.assignedWards.forEach((ward) => socket.emit('join:ward', ward))
      }

      // Commissioner-level views can join a shared room for global events.
      if (user.role === 'commissioner' || user.role === 'admin' || user.role === 'executive_engineer') {
        socket.emit('join:commissioner')
      }
    }

    const onDisconnect = () => setIsConnected(false)
    const onConnectError = (err) => setLastError(err?.message || 'socket connection error')

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.disconnect()
      socketRef.current = null
    }
  }, [isAuthenticated, user])

  const value = useMemo(
    () => ({
      socket: socketRef.current,
      isConnected,
      lastError,
    }),
    [isConnected, lastError],
  )

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}

export function useSocket() {
  const ctx = useContext(SocketContext)
  if (!ctx) {
    throw new Error('useSocket must be used within SocketProvider')
  }
  return ctx
}

