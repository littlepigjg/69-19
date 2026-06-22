import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useLongPress } from '../hooks/useLongPress'

describe('hooks/useLongPress', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('should return handlers object', () => {
    const { result } = renderHook(() => useLongPress())
    expect(result.current.handlers).toBeDefined()
    expect(typeof result.current.handlers.onTouchStart).toBe('function')
    expect(typeof result.current.handlers.onTouchEnd).toBe('function')
    expect(typeof result.current.handlers.onContextMenu).toBe('function')
    expect(typeof result.current.handlers.onClick).toBe('function')
  })

  it('should trigger onLongPress after delay', () => {
    const onLongPress = vi.fn()
    const onClick = vi.fn()
    const { result } = renderHook(() => useLongPress({
      onLongPress,
      onClick,
      delay: 500
    }))

    const touchEvent = {
      touches: [{ clientX: 100, clientY: 100 }],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    act(() => {
      result.current.handlers.onTouchStart(touchEvent)
    })

    expect(onLongPress).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(499)
    })
    expect(onLongPress).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(onLongPress).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('should trigger onClick on quick tap without long press', () => {
    const onLongPress = vi.fn()
    const onClick = vi.fn()
    const { result } = renderHook(() => useLongPress({
      onLongPress,
      onClick,
      delay: 500
    }))

    const touchEvent = {
      touches: [{ clientX: 100, clientY: 100 }],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    act(() => {
      result.current.handlers.onTouchStart(touchEvent)
    })

    act(() => {
      vi.advanceTimersByTime(100)
    })

    act(() => {
      result.current.handlers.onTouchEnd(touchEvent)
    })

    expect(onLongPress).not.toHaveBeenCalled()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('should not trigger long press when touch moves beyond threshold', () => {
    const onLongPress = vi.fn()
    const onClick = vi.fn()
    const { result } = renderHook(() => useLongPress({
      onLongPress,
      onClick,
      delay: 500,
      moveThreshold: 10
    }))

    const startEvent = {
      touches: [{ clientX: 100, clientY: 100 }],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    const moveEvent = {
      touches: [{ clientX: 120, clientY: 100 }],
      preventDefault: vi.fn()
    }

    act(() => {
      result.current.handlers.onTouchStart(startEvent)
    })

    act(() => {
      result.current.handlers.onTouchMove(moveEvent)
    })

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('should allow long press when touch moves within threshold', () => {
    const onLongPress = vi.fn()
    const onClick = vi.fn()
    const { result } = renderHook(() => useLongPress({
      onLongPress,
      onClick,
      delay: 500,
      moveThreshold: 10
    }))

    const startEvent = {
      touches: [{ clientX: 100, clientY: 100 }],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    const moveEvent = {
      touches: [{ clientX: 105, clientY: 102 }],
      preventDefault: vi.fn()
    }

    act(() => {
      result.current.handlers.onTouchStart(startEvent)
    })

    act(() => {
      result.current.handlers.onTouchMove(moveEvent)
    })

    act(() => {
      vi.advanceTimersByTime(500)
    })

    expect(onLongPress).toHaveBeenCalledTimes(1)
  })

  it('should not trigger long press on rapid double tap', () => {
    const onLongPress = vi.fn()
    const { result } = renderHook(() => useLongPress({
      onLongPress,
      delay: 500
    }))

    const touchEvent = {
      touches: [{ clientX: 100, clientY: 100 }],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    act(() => {
      result.current.handlers.onTouchStart(touchEvent)
    })

    act(() => {
      vi.advanceTimersByTime(100)
    })

    act(() => {
      result.current.handlers.onTouchEnd(touchEvent)
    })

    act(() => {
      vi.advanceTimersByTime(50)
    })

    act(() => {
      result.current.handlers.onTouchStart(touchEvent)
    })

    act(() => {
      vi.advanceTimersByTime(400)
    })

    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('should trigger context menu handler on right click', () => {
    const onLongPress = vi.fn()
    const { result } = renderHook(() => useLongPress({
      onLongPress
    }))

    const contextEvent = {
      clientX: 100,
      clientY: 100,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    act(() => {
      result.current.handlers.onContextMenu(contextEvent)
    })

    expect(contextEvent.preventDefault).toHaveBeenCalled()
    expect(contextEvent.stopPropagation).toHaveBeenCalled()
    expect(onLongPress).toHaveBeenCalledWith(contextEvent)
  })

  it('should prevent default on touch end after long press', () => {
    const onLongPress = vi.fn()
    const { result } = renderHook(() => useLongPress({
      onLongPress,
      delay: 500
    }))

    const touchEvent = {
      touches: [{ clientX: 100, clientY: 100 }],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    act(() => {
      result.current.handlers.onTouchStart(touchEvent)
    })

    act(() => {
      vi.advanceTimersByTime(600)
    })

    expect(onLongPress).toHaveBeenCalled()

    const endEvent = { preventDefault: vi.fn() }
    act(() => {
      result.current.handlers.onTouchEnd(endEvent)
    })

    expect(endEvent.preventDefault).toHaveBeenCalled()
  })

  it('should cleanup timer on unmount', () => {
    const onLongPress = vi.fn()
    const { result, unmount } = renderHook(() => useLongPress({
      onLongPress,
      delay: 500
    }))

    const touchEvent = {
      touches: [{ clientX: 100, clientY: 100 }],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    }

    act(() => {
      result.current.handlers.onTouchStart(touchEvent)
    })

    unmount()

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(onLongPress).not.toHaveBeenCalled()
  })
})
