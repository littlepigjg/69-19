import React, { useState, useEffect, useRef, useCallback } from 'react'
import { formatShortcut, matchShortcut } from '../lib/shortcuts'

export function ContextMenu({
  x, y, items, onClose, visible,
  headerTitle, headerStatus, headerColor
}) {
  const menuRef = useRef(null)
  const mountedRef = useRef(false)
  const prevVisibleRef = useRef(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [isRendered, setIsRendered] = useState(false)
  const safeSetSelected = useCallback((updater) => {
    if (!mountedRef.current) return
    setSelectedIndex(updater)
  }, [])

  const validItems = items.filter(item => !item.hidden && !item.divider)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (visible) {
      if (!prevVisibleRef.current) {
        safeSetSelected(-1)
      }
      setIsRendered(true)
      prevVisibleRef.current = true

      const id = requestAnimationFrame(() => {
        if (!mountedRef.current || !menuRef.current) return
        const rect = menuRef.current.getBoundingClientRect()
        const viewportW = window.innerWidth
        const viewportH = window.innerHeight
        let left = x
        let top = y
        if (left + rect.width > viewportW) {
          left = Math.max(8, viewportW - rect.width - 8)
        }
        if (top + rect.height > viewportH) {
          top = Math.max(8, viewportH - rect.height - 8)
        }
        menuRef.current.style.left = `${left}px`
        menuRef.current.style.top = `${top}px`
      })

      return () => cancelAnimationFrame(id)
    } else {
      prevVisibleRef.current = false
      const id = setTimeout(() => {
        if (mountedRef.current) setIsRendered(false)
      }, 160)
      return () => clearTimeout(id)
    }
  }, [visible, x, y, safeSetSelected])

  useEffect(() => {
    if (!visible) return

    const handleClickOutside = (e) => {
      if (!mountedRef.current) return
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose?.()
      }
    }

    const handleKeyDown = (e) => {
      if (!mountedRef.current) return
      const key = e.key.toLowerCase()

      if (key === 'escape') {
        e.preventDefault()
        onClose?.()
        return
      }
      if (key === 'arrowdown') {
        e.preventDefault()
        safeSetSelected(prev => {
          if (prev < 0) return 0
          if (prev >= validItems.length - 1) return 0
          return prev + 1
        })
      } else if (key === 'arrowup') {
        e.preventDefault()
        safeSetSelected(prev => {
          if (prev < 0) return validItems.length - 1
          if (prev <= 0) return validItems.length - 1
          return prev - 1
        })
      } else if (key === 'enter') {
        e.preventDefault()
        setSelectedIndex(curr => {
          if (curr >= 0 && curr < validItems.length) {
            const item = validItems[curr]
            if (!item.disabled && !item.loading) {
              setTimeout(() => item.onClick?.(), 0)
            }
          }
          return curr
        })
      } else if (key === 'tab') {
        e.preventDefault()
        safeSetSelected(prev => {
          if (prev < 0) return 0
          if (prev >= validItems.length - 1) return 0
          return prev + 1
        })
      } else {
        const item = validItems.find(i => matchShortcut(e.key, i.shortcut))
        if (item && !item.disabled && !item.loading) {
          e.preventDefault()
          item.onClick?.()
        }
      }
    }

    const handleWheel = (e) => {
      if (menuRef.current?.contains(e.target)) {
        e.stopPropagation()
      }
    }

    const handleContextMenu = (e) => {
      if (!menuRef.current?.contains(e.target)) {
        onClose?.()
      }
    }

    document.addEventListener('mousedown', handleClickOutside, true)
    document.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('contextmenu', handleContextMenu, true)
    document.addEventListener('wheel', handleWheel, { passive: false, capture: true })

    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true)
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('contextmenu', handleContextMenu, true)
      document.removeEventListener('wheel', handleWheel, { capture: true })
    }
  }, [visible, validItems, onClose, safeSetSelected])

  if (!visible && !isRendered) return null

  const colorMap = {
    default: '#374151',
    primary: '#4f46e5',
    success: '#059669',
    warning: '#d97706',
    danger: '#dc2626'
  }

  const showHeader = headerTitle || headerStatus

  return (
    <div
      ref={menuRef}
      onContextMenu={e => e.preventDefault()}
      style={{
        position: 'fixed',
        background: '#fff',
        borderRadius: 10,
        padding: showHeader ? '4px 6px 6px' : 6,
        boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
        border: '1px solid #e5e7eb',
        zIndex: 1500,
        minWidth: 280,
        maxWidth: 380,
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.95)',
        transformOrigin: 'top left',
        transition: 'opacity 0.15s ease-out, transform 0.15s ease-out',
        userSelect: 'none',
        pointerEvents: visible ? 'auto' : 'none'
      }}
    >
      {showHeader && (
        <div style={{
          padding: '10px 12px',
          marginBottom: 4,
          borderRadius: 8,
          background: headerColor ? `${headerColor}10` : '#f9fafb',
          borderLeft: `3px solid ${headerColor || '#6366f1'}`,
          fontSize: 12
        }}>
          <div style={{ fontWeight: 600, color: '#1f2937', marginBottom: 2 }}>
            {headerTitle}
          </div>
          {headerStatus && (
            <div style={{
              fontSize: 11,
              color: headerColor || '#6b7280',
              display: 'flex',
              alignItems: 'center',
              gap: 4
            }}>
              <span style={{ animation: 'spin 0.8s linear infinite', display: 'inline-block' }}>⏳</span>
              {headerStatus}
            </div>
          )}
        </div>
      )}

      {items.map((item, idx) => {
        if (item.divider) {
          return (
            <div
              key={`divider-${idx}`}
              style={{
                height: 1,
                background: '#e5e7eb',
                margin: '4px 4px'
              }}
            />
          )
        }
        if (item.hidden) return null

        const validIdx = validItems.indexOf(item)
        const isSelected = validIdx === selectedIndex
        const textColor = colorMap[item.color] || colorMap.default

        const handleClick = (e) => {
          e.stopPropagation()
          if (!item.disabled && !item.loading) {
            item.onClick?.()
          }
        }

        const handleMouseEnter = () => {
          safeSetSelected(validIdx)
        }

        return (
          <button
            key={`${item.label || 'divider'}-${idx}`}
            onClick={handleClick}
            onMouseEnter={handleMouseEnter}
            disabled={item.disabled || item.loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: '100%',
              textAlign: 'left',
              padding: '10px 12px',
              border: 'none',
              background: isSelected ? '#eef2ff' : 'transparent',
              cursor: item.disabled || item.loading ? 'not-allowed' : 'pointer',
              borderRadius: 6,
              fontSize: 14,
              color: item.disabled ? '#9ca3af' : textColor,
              opacity: item.disabled ? 0.5 : 1,
              transition: 'background 0.1s',
              position: 'relative',
              overflow: 'hidden'
            }}
          >
            {item.loading && (
              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, transparent, rgba(99,102,241,0.06), transparent)',
                animation: 'shimmer 1.5s infinite'
              }} />
            )}
            {item.icon && (
              <span style={{
                fontSize: 16, width: 22, textAlign: 'center',
                position: 'relative', zIndex: 1,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
              }}>
                {item.loading ? (
                  <span style={{ animation: 'spin 0.8s linear infinite', display: 'inline-block' }}>⏳</span>
                ) : item.icon}
              </span>
            )}
            <span style={{ flex: 1, position: 'relative', zIndex: 1 }}>
              {item.label}
              {item.badge && (
                <span style={{
                  marginLeft: 8,
                  fontSize: 10,
                  padding: '2px 6px',
                  borderRadius: 999,
                  background: item.badgeColor || '#f3f4f6',
                  color: item.badgeTextColor || '#6b7280',
                  fontWeight: 500
                }}>
                  {item.badge}
                </span>
              )}
            </span>
            {item.shortcut && (
              <span style={{
                fontSize: 11,
                color: item.disabled ? '#d1d5db' : '#9ca3af',
                background: item.loading ? '#eef2ff' : '#f3f4f6',
                padding: '3px 8px',
                borderRadius: 4,
                fontWeight: 500,
                whiteSpace: 'nowrap',
                position: 'relative',
                zIndex: 1,
                transition: 'all 0.15s'
              }}>
                {formatShortcut(item.shortcut)}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function useContextMenu() {
  const mountedRef = useRef(false)
  const [state, setState] = useState({
    visible: false,
    x: 0,
    y: 0,
    items: [],
    contextData: null,
    headerTitle: null,
    headerStatus: null,
    headerColor: null
  })

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const safeSetState = useCallback((updater) => {
    if (!mountedRef.current) return
    setState(updater)
  }, [])

  const show = useCallback((e, items, options = {}) => {
    e.preventDefault?.()
    e.stopPropagation?.()
    const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0
    const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0
    safeSetState({
      visible: true,
      x: clientX,
      y: clientY,
      items: Array.isArray(items) ? [...items] : [],
      contextData: options.contextData ?? null,
      headerTitle: options.headerTitle ?? null,
      headerStatus: options.headerStatus ?? null,
      headerColor: options.headerColor ?? null
    })
  }, [safeSetState])

  const hide = useCallback(() => {
    safeSetState(s => ({ ...s, visible: false }))
  }, [safeSetState])

  const updateItems = useCallback((itemsOrUpdater) => {
    safeSetState(s => {
      const newItems = typeof itemsOrUpdater === 'function'
        ? itemsOrUpdater(s.items)
        : itemsOrUpdater
      return { ...s, items: Array.isArray(newItems) ? [...newItems] : s.items }
    })
  }, [safeSetState])

  const updateItem = useCallback((indexOrPredicate, updates) => {
    safeSetState(s => {
      const newItems = [...s.items]
      const idx = typeof indexOrPredicate === 'function'
        ? newItems.findIndex(indexOrPredicate)
        : indexOrPredicate
      if (idx >= 0 && idx < newItems.length && !newItems[idx].divider) {
        newItems[idx] = { ...newItems[idx], ...updates }
      }
      return { ...s, items: newItems }
    })
  }, [safeSetState])

  const setHeader = useCallback((header) => {
    safeSetState(s => ({
      ...s,
      headerTitle: header?.title ?? s.headerTitle,
      headerStatus: header?.status ?? s.headerStatus,
      headerColor: header?.color ?? s.headerColor
    }))
  }, [safeSetState])

  return {
    ...state,
    show,
    hide,
    updateItems,
    updateItem,
    setHeader,
    ContextMenuComponent: (
      <ContextMenu
        x={state.x}
        y={state.y}
        items={state.items}
        onClose={hide}
        visible={state.visible}
        headerTitle={state.headerTitle}
        headerStatus={state.headerStatus}
        headerColor={state.headerColor}
      />
    )
  }
}

export default ContextMenu
