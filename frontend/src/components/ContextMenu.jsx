import React, { useState, useEffect, useRef, useCallback } from 'react'

export function ContextMenu({ x, y, items, onClose, visible }) {
  const menuRef = useRef(null)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [mounted, setMounted] = useState(false)

  const validItems = items.filter(item => !item.hidden && !item.divider)

  useEffect(() => {
    if (visible) {
      setMounted(true)
      setSelectedIndex(-1)
      requestAnimationFrame(() => {
        if (menuRef.current) {
          const rect = menuRef.current.getBoundingClientRect()
          const viewportW = window.innerWidth
          const viewportH = window.innerHeight
          let left = x
          let top = y
          if (left + rect.width > viewportW) {
            left = viewportW - rect.width - 8
          }
          if (top + rect.height > viewportH) {
            top = viewportH - rect.height - 8
          }
          menuRef.current.style.left = `${left}px`
          menuRef.current.style.top = `${top}px`
          menuRef.current.style.opacity = '1'
          menuRef.current.style.transform = 'scale(1)'
        }
      })
    }
  }, [visible, x, y])

  useEffect(() => {
    if (!visible) return

    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose?.()
      }
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose?.()
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex(prev => {
          if (prev < 0) return 0
          if (prev >= validItems.length - 1) return 0
          return prev + 1
        })
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex(prev => {
          if (prev < 0) return validItems.length - 1
          if (prev <= 0) return validItems.length - 1
          return prev - 1
        })
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (selectedIndex >= 0 && selectedIndex < validItems.length) {
          const item = validItems[selectedIndex]
          if (!item.disabled && !item.loading) {
            item.onClick?.()
          }
        }
      } else {
        const key = e.key.toLowerCase()
        const item = validItems.find(i => i.shortcut?.toLowerCase() === key)
        if (item && !item.disabled && !item.loading) {
          e.preventDefault()
          item.onClick?.()
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('contextmenu', onClose)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('contextmenu', onClose)
    }
  }, [visible, selectedIndex, validItems, onClose])

  if (!visible && !mounted) return null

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
        minWidth: 220,
        opacity: 0,
        transform: 'scale(0.95)',
        transformOrigin: 'top left',
        transition: 'opacity 0.15s ease-out, transform 0.15s ease-out',
        userSelect: 'none'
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

        const handleClick = (e) => {
          e.stopPropagation()
          if (!item.disabled && !item.loading) {
            item.onClick?.()
          }
        }

        const handleMouseEnter = () => {
          setSelectedIndex(validIdx)
        }

        const colorMap = {
          default: '#374151',
          primary: '#4f46e5',
          success: '#059669',
          warning: '#d97706',
          danger: '#dc2626'
        }
        const textColor = colorMap[item.color] || colorMap.default

        return (
          <button
            key={idx}
            onClick={handleClick}
            onMouseEnter={handleMouseEnter}
            disabled={item.disabled || item.loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: '100%',
              textAlign: 'left',
              padding: '8px 12px',
              border: 'none',
              background: isSelected ? '#f3f4f6' : 'transparent',
              cursor: item.disabled || item.loading ? 'not-allowed' : 'pointer',
              borderRadius: 6,
              fontSize: 14,
              color: item.disabled ? '#9ca3af' : textColor,
              opacity: item.disabled ? 0.5 : 1,
              transition: 'background 0.1s'
            }}
          >
            {item.icon && (
              <span style={{ fontSize: 16, width: 20, textAlign: 'center' }}>
                {item.loading ? '⏳' : item.icon}
              </span>
            )}
            <span style={{ flex: 1 }}>{item.label}</span>
            {item.shortcut && (
              <span style={{
                fontSize: 11,
                color: '#9ca3af',
                background: '#f3f4f6',
                padding: '2px 6px',
                borderRadius: 4,
                fontWeight: 500,
                textTransform: 'uppercase'
              }}>
                {item.shortcut}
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
    items: []
  })

  const show = useCallback((e, items) => {
    e.preventDefault?.()
    e.stopPropagation?.()
    const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0
    const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0
    setState({
      visible: true,
      x: clientX,
      y: clientY,
      items
    })
  }, [])

  const hide = useCallback(() => {
    setState(s => ({ ...s, visible: false }))
  }, [])

  return {
    ...state,
    show,
    hide,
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
