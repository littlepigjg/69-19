import React, { useState, useEffect, useRef, useCallback } from 'react'
import { formatShortcut, matchShortcut } from '../lib/shortcuts'

export function ContextMenu({ x, y, items, onClose, visible, onSelectionChange }) {
  const menuRef = useRef(null)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [mounted, setMounted] = useState(false)
  const prevVisibleRef = useRef(false)

  const validItems = items.filter(item => !item.hidden && !item.divider)

  useEffect(() => {
    if (visible && !prevVisibleRef.current) {
      setMounted(true)
      setSelectedIndex(-1)
    }
    prevVisibleRef.current = visible

    if (visible) {
      requestAnimationFrame(() => {
        if (menuRef.current) {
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
          menuRef.current.style.opacity = '1'
          menuRef.current.style.transform = 'scale(1)'
        }
      })
    }
  }, [visible, x, y, items])

  useEffect(() => {
    if (selectedIndex >= 0 && selectedIndex < validItems.length) {
      onSelectionChange?.(validItems[selectedIndex])
    }
  }, [selectedIndex, validItems, onSelectionChange])

  useEffect(() => {
    if (!visible) return

    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose?.()
      }
    }

    const handleKeyDown = (e) => {
      const key = e.key.toLowerCase()

      if (key === 'escape') {
        e.preventDefault()
        onClose?.()
        return
      }
      if (key === 'arrowdown') {
        e.preventDefault()
        setSelectedIndex(prev => {
          if (prev < 0) return 0
          if (prev >= validItems.length - 1) return 0
          return prev + 1
        })
      } else if (key === 'arrowup') {
        e.preventDefault()
        setSelectedIndex(prev => {
          if (prev < 0) return validItems.length - 1
          if (prev <= 0) return validItems.length - 1
          return prev - 1
        })
      } else if (key === 'enter') {
        e.preventDefault()
        if (selectedIndex >= 0 && selectedIndex < validItems.length) {
          const item = validItems[selectedIndex]
          if (!item.disabled && !item.loading) {
            item.onClick?.()
          }
        }
      } else if (key === 'tab') {
        e.preventDefault()
        setSelectedIndex(prev => {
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
      if (menuRef.current && menuRef.current.contains(e.target)) {
        e.stopPropagation()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('contextmenu', onClose)
    document.addEventListener('wheel', handleWheel, true)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('contextmenu', onClose)
      document.removeEventListener('wheel', handleWheel, true)
    }
  }, [visible, selectedIndex, validItems, onClose])

  if (!visible && !mounted) return null

  const colorMap = {
    default: '#374151',
    primary: '#4f46e5',
    success: '#059669',
    warning: '#d97706',
    danger: '#dc2626'
  }

  return (
    <div
      ref={menuRef}
      onContextMenu={e => e.preventDefault()}
      style={{
        position: 'fixed',
        background: '#fff',
        borderRadius: 10,
        padding: 6,
        boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
        border: '1px solid #e5e7eb',
        zIndex: 1500,
        minWidth: 260,
        maxWidth: 360,
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.95)',
        transformOrigin: 'top left',
        transition: 'opacity 0.15s ease-out, transform 0.15s ease-out',
        userSelect: 'none',
        pointerEvents: visible ? 'auto' : 'none'
      }}
    >
      {items.map((item, idx) => {
        if (item.divider) {
          return (
            <div
              key={`divider-${idx}`}
              style={{
                height: 1,
                background: '#e5e7eb',
                margin: '6px 4px'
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
          setSelectedIndex(validIdx)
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
                background: 'linear-gradient(90deg, transparent, rgba(99,102,241,0.08), transparent)',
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
  const [state, setState] = useState({
    visible: false,
    x: 0,
    y: 0,
    items: [],
    contextData: null
  })

  const show = useCallback((e, items, contextData = null) => {
    e.preventDefault?.()
    e.stopPropagation?.()
    const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0
    const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0
    setState({
      visible: true,
      x: clientX,
      y: clientY,
      items: [...items],
      contextData
    })
  }, [])

  const hide = useCallback(() => {
    setState(s => ({ ...s, visible: false }))
  }, [])

  const updateItems = useCallback((itemsOrUpdater) => {
    setState(s => {
      const newItems = typeof itemsOrUpdater === 'function'
        ? itemsOrUpdater(s.items)
        : itemsOrUpdater
      return { ...s, items: [...newItems] }
    })
  }, [])

  const updateItem = useCallback((indexOrPredicate, updates) => {
    setState(s => {
      const newItems = [...s.items]
      const idx = typeof indexOrPredicate === 'function'
        ? newItems.findIndex(indexOrPredicate)
        : indexOrPredicate
      if (idx >= 0 && idx < newItems.length && !newItems[idx].divider) {
        newItems[idx] = { ...newItems[idx], ...updates }
      }
      return { ...s, items: newItems }
    })
  }, [])

  return {
    ...state,
    show,
    hide,
    updateItems,
    updateItem,
    ContextMenuComponent: (
      <ContextMenu
        x={state.x}
        y={state.y}
        items={state.items}
        onClose={hide}
        visible={state.visible}
      />
    )
  }
}

export default ContextMenu
