import { useRef, useCallback, useEffect } from 'react'

export function useLongPress({
  onLongPress,
  onClick,
  delay = 500,
  moveThreshold = 10
} = {}) {
  const timerRef = useRef(null)
  const isLongPress = useRef(false)
  const touchStartRef = useRef({ x: 0, y: 0, time: 0 })
  const pressCountRef = useRef(0)

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const handleTouchStart = useCallback((e) => {
    isLongPress.current = false
    pressCountRef.current += 1

    const touch = e.touches?.[0] || e
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now()
    }

    clearTimer()

    const currentPressCount = pressCountRef.current
    timerRef.current = setTimeout(() => {
      if (currentPressCount === pressCountRef.current) {
        isLongPress.current = true
        onLongPress?.(e)
      }
    }, delay)
  }, [delay, onLongPress, clearTimer])

  const handleTouchMove = useCallback((e) => {
    const touch = e.touches?.[0] || e
    const dx = Math.abs(touch.clientX - touchStartRef.current.x)
    const dy = Math.abs(touch.clientY - touchStartRef.current.y)

    if (dx > moveThreshold || dy > moveThreshold) {
      clearTimer()
    }
  }, [moveThreshold, clearTimer])

  const handleTouchEnd = useCallback((e) => {
    clearTimer()

    if (isLongPress.current) {
      e.preventDefault?.()
      isLongPress.current = false
      return
    }

    const dt = Date.now() - touchStartRef.current.time
    if (dt < delay) {
      onClick?.(e)
    }

    isLongPress.current = false
  }, [delay, onClick, clearTimer])

  const handleContextMenu = useCallback((e) => {
    e.preventDefault?.()
    e.stopPropagation?.()
    isLongPress.current = true
    onLongPress?.(e)
  }, [onLongPress])

  const handleClick = useCallback((e) => {
    if (!isLongPress.current) {
      onClick?.(e)
    }
    isLongPress.current = false
  }, [onClick])

  useEffect(() => {
    return () => clearTimer()
  }, [clearTimer])

  return {
    handlers: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: handleTouchEnd,
      onContextMenu: handleContextMenu,
      onClick: handleClick
    },
    isLongPress: isLongPress.current
  }
}

export default useLongPress
