import React, { useState, useCallback } from 'react'

export function Toast({ message, type, visible }) {
  if (!visible || !message) return null

  const bgColor = {
    success: '#10b981',
    error: '#ef4444',
    info: '#6366f1',
    warning: '#f59e0b'
  }[type] || '#6366f1'

  return (
    <div
      style={{
        position: 'fixed',
        top: 80,
        right: 24,
        zIndex: 2000,
        padding: '12px 20px',
        borderRadius: 10,
        background: bgColor,
        color: '#fff',
        fontWeight: 600,
        fontSize: 14,
        boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
        animation: 'slideIn 0.25s ease-out',
        display: 'flex',
        alignItems: 'center',
        gap: 8
      }}
    >
      <span style={{ fontSize: 16 }}>
        {type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'warning' ? '⚠' : 'ℹ'}
      </span>
      <span>{message}</span>
    </div>
  )
}

export function useToast() {
  const [toast, setToast] = useState({ message: '', type: 'info', visible: false, timer: null })

  const show = useCallback((message, type = 'success', duration = 2500) => {
    if (toast.timer) clearTimeout(toast.timer)
    const timer = setTimeout(() => {
      setToast(t => ({ ...t, visible: false }))
    }, duration)
    setToast({ message, type, visible: true, timer })
  }, [toast.timer])

  const hide = useCallback(() => {
    if (toast.timer) clearTimeout(toast.timer)
    setToast(t => ({ ...t, visible: false }))
  }, [toast.timer])

  return {
    toast,
    show,
    hide,
    ToastComponent: (
      <Toast
        message={toast.message}
        type={toast.type}
        visible={toast.visible}
      />
    )
  }
}

export default Toast
