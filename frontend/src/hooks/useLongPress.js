import { useRef, useCallback, useEffect } from 'react'

const GLOBAL_LOCK_KEY = '__long_press_global_lock__'
const GLOBAL_LOCK_TIMEOUT = 300

function getGlobalLock() {
  if (typeof window === 'undefined') return { locked: false, lockTime: 0 }
  if (!window[GLOBAL_LOCK_KEY]) {
    window[GLOBAL_LOCK_KEY] = { locked: false, lockTime: 0, owner: null }
  }
  return window[GLOBAL_LOCK_KEY]
}

function tryAcquireGlobalLock(ownerId) {
  const lock = getGlobalLock()
  const now = Date.now()
  if (lock.locked && (now - lock.lockTime) < GLOBAL_LOCK_TIMEOUT) {
    return false
  }
  lock.locked = true
  lock.lockTime = now
  lock.owner = ownerId
  return true
}

function releaseGlobalLock(ownerId) {
  const lock = getGlobalLock()
  if (lock.owner === ownerId) {
    lock.locked = false
    lock.owner = null
  }
}

export function useLongPress({
  onLongPress,
  onClick,
  delay = 500,
  moveThreshold = 10,
  enabled = true
} = {}) {
  const timerRef = useRef(null)
  const isLongPressRef = useRef(false)
  const pressSequenceRef = useRef(0)
  const startTouchRef = useRef({ x: 0, y: 0, time: 0, id: null })
  const processingRef = useRef(false)
  const ownerIdRef = useRef(Math.random().toString(36).slice(2))
  const hasLongPressFiredRef = useRef(false)

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const cleanup = useCallback(() => {
    clearTimer()
    releaseGlobalLock(ownerIdRef.current)
    processingRef.current = false
    hasLongPressFiredRef.current = false
  }, [clearTimer])

  const handleTouchStart = useCallback((e) => {
    if (!enabled) return
    if (processingRef.current) return

    const now = Date.now()
    const lock = getGlobalLock()
    if (lock.locked && (now - lock.lockTime) < 50) return

    const touch = (e.touches && e.touches[0]) || e
    const touchId = e.changedTouches?.[0]?.identifier ?? 0

    isLongPressRef.current = false
    hasLongPressFiredRef.current = false
    pressSequenceRef.current += 1
    startTouchRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: now,
      id: touchId
    }

    clearTimer()

    const seqAtStart = pressSequenceRef.current
    timerRef.current = setTimeout(() => {
      if (seqAtStart !== pressSequenceRef.current) return
      if (!enabled) return
      if (hasLongPressFiredRef.current) return
      if (!tryAcquireGlobalLock(ownerIdRef.current)) return

      processingRef.current = true
      isLongPressRef.current = true
      hasLongPressFiredRef.current = true
      try {
        onLongPress?.(e)
      } finally {
        setTimeout(() => {
          releaseGlobalLock(ownerIdRef.current)
          processingRef.current = false
        }, GLOBAL_LOCK_TIMEOUT)
      }
    }, delay)
  }, [delay, onLongPress, enabled, clearTimer])

  const handleTouchMove = useCallback((e) => {
    if (!enabled || timerRef.current === null) return

    const touch = (e.touches && e.touches[0]) || e
    const dx = Math.abs(touch.clientX - startTouchRef.current.x)
    const dy = Math.abs(touch.clientY - startTouchRef.current.y)

    if (dx > moveThreshold || dy > moveThreshold) {
      clearTimer()
    }
  }, [enabled, moveThreshold, clearTimer])

  const handleTouchEnd = useCallback((e) => {
    if (!enabled) return

    clearTimer()

    if (isLongPressRef.current || hasLongPressFiredRef.current) {
      e.preventDefault?.()
      isLongPressRef.current = false
      return
    }

    const dt = Date.now() - startTouchRef.current.time
    if (dt < delay && dt > 0 && !hasLongPressFiredRef.current) {
      if (tryAcquireGlobalLock(ownerIdRef.current)) {
        processingRef.current = true
        try {
          onClick?.(e)
        } finally {
          setTimeout(() => {
            releaseGlobalLock(ownerIdRef.current)
            processingRef.current = false
          }, GLOBAL_LOCK_TIMEOUT)
        }
      }
    }
  }, [delay, onClick, enabled, clearTimer])

  const handleContextMenu = useCallback((e) => {
    if (!enabled) return
    if (processingRef.current) {
      e.preventDefault?.()
      e.stopPropagation?.()
      return
    }
    if (!tryAcquireGlobalLock(ownerIdRef.current)) {
      e.preventDefault?.()
      e.stopPropagation?.()
      return
    }

    e.preventDefault?.()
    e.stopPropagation?.()
    processingRef.current = true
    isLongPressRef.current = true
    hasLongPressFiredRef.current = true

    try {
      onLongPress?.(e)
    } finally {
      setTimeout(() => {
        releaseGlobalLock(ownerIdRef.current)
        processingRef.current = false
      }, GLOBAL_LOCK_TIMEOUT)
    }
  }, [onLongPress, enabled])

  const handleClick = useCallback((e) => {
    if (!enabled) return
    if (hasLongPressFiredRef.current) return
    if (isLongPressRef.current) {
      isLongPressRef.current = false
      return
    }

    if (tryAcquireGlobalLock(ownerIdRef.current)) {
      processingRef.current = true
      try {
        onClick?.(e)
      } finally {
        setTimeout(() => {
          releaseGlobalLock(ownerIdRef.current)
          processingRef.current = false
        }, GLOBAL_LOCK_TIMEOUT)
      }
    }
  }, [onClick, enabled])

  useEffect(() => {
    return cleanup
  }, [cleanup])

  return {
    handlers: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: handleTouchEnd,
      onContextMenu: handleContextMenu,
      onClick: handleClick
    },
    isLongPress: isLongPressRef.current,
    isProcessing: processingRef.current
  }
}

export default useLongPress
