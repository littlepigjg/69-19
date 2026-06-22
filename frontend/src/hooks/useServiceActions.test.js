import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

vi.mock('./useApi', () => ({
  default: vi.fn(() => ({
    post: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    get: vi.fn()
  }))
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn()
}))

import { useServiceActions } from './useServiceActions'
import useApi from './useApi'

describe('hooks/useServiceActions', () => {
  let mockApi
  let mockToast
  let mockConfirm
  let mockFetchServices
  let mockFetchMaintenance

  const mockServices = [
    { id: 1, name: '服务A', type: 'http', summary: { status: 'up' } },
    { id: 2, name: '服务B', type: 'http', summary: { status: 'down' } }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    mockApi = {
      post: vi.fn().mockResolvedValue({ success: true }),
      put: vi.fn().mockResolvedValue({ success: true }),
      del: vi.fn().mockResolvedValue({ success: true })
    }
    useApi.mockReturnValue(mockApi)

    mockToast = vi.fn()
    mockConfirm = vi.fn().mockResolvedValue(false)
    mockFetchServices = vi.fn()
    mockFetchMaintenance = vi.fn().mockResolvedValue([])
  })

  const render = (svcs = mockServices, maint = []) => {
    return renderHook(() => useServiceActions({
      services: svcs,
      maintenance: maint,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))
  }

  it('should initialize with no loading state', () => {
    const { result } = render()
    expect(result.current.isAnyLoading()).toBe(false)
    expect(result.current.getTotalLoadingCount()).toBe(0)
    expect(result.current.allLoadingServices).toEqual([])
    expect(result.current.activeLoadingServiceId).toBe(null)

    const state1 = result.current.getLoadingState(mockServices[0])
    expect(state1.any).toBe(false)
    expect(state1.check).toBe(false)
    expect(state1.count).toBe(0)
  })

  it('should track loading state and notify subscribers', async () => {
    const { result } = render()
    const subscriber = vi.fn()
    result.current.subscribe(subscriber)

    expect(result.current.isLoading('check-1')).toBe(false)
    expect(result.current.isServiceLoading(1)).toBe(false)

    let resolveCheck
    mockApi.post.mockImplementationOnce(() => {
      return new Promise(resolve => {
        resolveCheck = () => resolve({ success: true })
      })
    })

    await act(async () => {
      const promise = result.current.handleTriggerCheck(mockServices[0])
      expect(result.current.isLoading('check-1')).toBe(true)
      expect(result.current.isServiceLoading(1)).toBe(true)
      expect(result.current.activeLoadingServiceId).toBe(1)
      expect(result.current.allLoadingServices).toContain(1)
      expect(result.current.isAnyLoading()).toBe(true)
      expect(subscriber).toHaveBeenCalled()
      resolveCheck()
      await promise
    })

    expect(result.current.isLoading('check-1')).toBe(false)
    expect(result.current.isServiceLoading(1)).toBe(false)
    expect(result.current.isAnyLoading()).toBe(false)
    expect(result.current.allLoadingServices).not.toContain(1)
    expect(mockToast).toHaveBeenCalledWith(
      expect.stringContaining('已触发'),
      'success'
    )
  })

  it('should prevent duplicate operations using operation lock', async () => {
    const { result } = render()

    let resolveCheck
    mockApi.post.mockImplementationOnce(() => {
      return new Promise(resolve => {
        resolveCheck = () => resolve({ success: true })
      })
    })

    await act(async () => {
      const p1 = result.current.handleTriggerCheck(mockServices[0])
      const p2 = result.current.handleTriggerCheck(mockServices[0])
      resolveCheck()
      await p1
      await p2
    })

    expect(mockApi.post).toHaveBeenCalledTimes(1)
  })

  it('should support subscribe and unsubscribe pattern', () => {
    const { result } = render()
    const sub1 = vi.fn()
    const sub2 = vi.fn()

    const unsub1 = result.current.subscribe(sub1)
    const unsub2 = result.current.subscribe(sub2)

    const subCountBefore = sub1.mock.calls.length

    mockApi.post.mockResolvedValueOnce({ success: true })
    act(() => {
      result.current.handleTriggerCheck(mockServices[0])
    })

    expect(sub1).toHaveBeenCalledTimes(subCountBefore + 1)
    expect(sub2).toHaveBeenCalledTimes(subCountBefore + 1)

    unsub1()
    const subCountBefore2 = sub2.mock.calls.length

    act(() => {
      result.current.handleQuickMaintenance(mockServices[1], 30)
    })

    expect(sub1).toHaveBeenCalledTimes(subCountBefore + 1)
    expect(sub2).toHaveBeenCalledTimes(subCountBefore2 + 1)

    unsub2()
  })

  it('should handle quick maintenance action', async () => {
    const { result } = render()

    await act(async () => {
      await result.current.handleQuickMaintenance(mockServices[0], 60)
    })

    expect(mockApi.post).toHaveBeenCalledWith(
      '/maintenance/quick',
      { service_id: 1, minutes: 60 }
    )
    expect(result.current.isLoading('maint-1')).toBe(false)
    expect(mockToast).toHaveBeenCalledWith(
      expect.stringContaining('已设置 60 分钟'),
      'success'
    )
  })

  it('should track separate loading states for different services independently', async () => {
    const { result } = render()

    let resolve1, resolve2
    mockApi.post
      .mockImplementationOnce(() => new Promise(r => { resolve1 = () => r({}) }))
      .mockImplementationOnce(() => new Promise(r => { resolve2 = () => r({}) }))

    await act(async () => {
      const p1 = result.current.handleTriggerCheck(mockServices[0])
      const p2 = result.current.handleCloneService(mockServices[1])

      expect(result.current.isLoading('check-1')).toBe(true)
      expect(result.current.isLoading('clone-2')).toBe(true)
      expect(result.current.isServiceLoading(1)).toBe(true)
      expect(result.current.isServiceLoading(2)).toBe(true)
      expect(result.current.allLoadingServices).toHaveLength(2)
      expect(result.current.allLoadingServices).toContain(1)
      expect(result.current.allLoadingServices).toContain(2)
      expect(result.current.getTotalLoadingCount()).toBe(2)

      resolve1()
      await p1
    })

    expect(result.current.isServiceLoading(1)).toBe(false)
    expect(result.current.isServiceLoading(2)).toBe(true)
    expect(result.current.getTotalLoadingCount()).toBe(1)

    await act(async () => {
      resolve2()
    })

    expect(result.current.isAnyLoading()).toBe(false)
  })

  it('getLoadingState should return correct activeLabel and isActive', async () => {
    const { result } = render()

    let resolveClone
    mockApi.post.mockImplementationOnce(() => new Promise(r => {
      resolveClone = () => r({})
    }))

    await act(async () => {
      const promise = result.current.handleCloneService(mockServices[0])

      const state = result.current.getLoadingState(mockServices[0])
      expect(state.check).toBe(false)
      expect(state.clone).toBe(true)
      expect(state.maint).toBe(false)
      expect(state.any).toBe(true)
      expect(state.count).toBe(1)
      expect(state.isActive).toBe(true)
      expect(state.activeLabel).toBe('克隆中')

      resolveClone()
      await promise
    })

    const stateAfter = result.current.getLoadingState(mockServices[0])
    expect(stateAfter.any).toBe(false)
    expect(stateAfter.isActive).toBe(false)
    expect(stateAfter.activeLabel).toBe(null)
  })

  it('delete should require confirmation and only proceed if confirmed', async () => {
    const { result } = render()

    mockConfirm.mockResolvedValueOnce(false)
    await act(async () => {
      await result.current.handleDeleteService(mockServices[0])
    })
    expect(mockConfirm).toHaveBeenCalled()
    expect(mockApi.del).not.toHaveBeenCalled()

    mockConfirm.mockResolvedValueOnce(true)
    await act(async () => {
      await result.current.handleDeleteService(mockServices[0])
    })
    expect(mockApi.del).toHaveBeenCalledWith('/services/1')
    expect(mockToast).toHaveBeenCalledWith(
      expect.stringContaining('已删除'),
      'success'
    )
  })

  it('clearAllLoading should reset everything', async () => {
    const { result } = render()

    mockApi.post.mockImplementationOnce(() => new Promise(() => {}))

    await act(async () => {
      result.current.handleTriggerCheck(mockServices[0])
    })

    expect(result.current.isAnyLoading()).toBe(true)

    act(() => {
      result.current.clearAllLoading()
    })

    expect(result.current.isAnyLoading()).toBe(false)
    expect(result.current.activeLoadingServiceId).toBe(null)
    expect(result.current.isServiceLoading(1)).toBe(false)
  })

  it('should handle API errors gracefully and unlock state', async () => {
    const { result } = render()
    const err = new Error('Network error')

    mockApi.post.mockRejectedValueOnce(err)

    await act(async () => {
      await result.current.handleTriggerCheck(mockServices[0])
    })

    expect(result.current.isLoading('check-1')).toBe(false)
    expect(result.current.isAnyLoading()).toBe(false)
    expect(mockToast).toHaveBeenCalledWith('Network error', 'error')

    mockApi.post.mockResolvedValueOnce({ success: true })
    await act(async () => {
      await result.current.handleTriggerCheck(mockServices[0])
    })
    expect(mockToast).toHaveBeenLastCalledWith(
      expect.stringContaining('已触发'),
      'success'
    )
  })

  it('activeLoadingInfo should return service info and label', async () => {
    const { result } = render()

    expect(result.current.activeLoadingInfo).toBe(null)

    let resolve
    mockApi.post.mockImplementationOnce(() => new Promise(r => {
      resolve = () => r({})
    }))

    await act(async () => {
      const p = result.current.handleQuickMaintenance(mockServices[0], 30)
      expect(result.current.activeLoadingInfo).toEqual({
        serviceId: 1,
        label: '设置维护中'
      })
      resolve()
      await p
    })

    expect(result.current.activeLoadingInfo).toBe(null)
  })

  it('should prevent duplicate operations on the SAME service via operationLockKey', async () => {
    const { result } = render()

    let resolve1, resolve2
    mockApi.post
      .mockImplementationOnce(() => new Promise(r => { resolve1 = () => r({}) }))
      .mockImplementationOnce(() => new Promise(r => { resolve2 = () => r({}) }))

    await act(async () => {
      result.current.handleTriggerCheck(mockServices[0])
    })

    expect(result.current.isServiceLoading(1)).toBe(true)
    expect(result.current.getLoadingState(mockServices[0]).count).toBe(1)

    await act(async () => {
      const p = result.current.handleTriggerCheck(mockServices[0])
      resolve1()
      await p
    })

    expect(mockApi.post).toHaveBeenCalledTimes(1)

    await act(async () => {
      result.current.handleTriggerCheck(mockServices[1])
    })

    expect(mockApi.post).toHaveBeenCalledTimes(2)
    expect(result.current.isServiceLoading(1)).toBe(false)
    expect(result.current.isServiceLoading(2)).toBe(true)
  })
})
