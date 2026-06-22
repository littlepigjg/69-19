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

  const mockMaintenance = []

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

  it('should initialize with no loading state', () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

    expect(result.current.allLoadingServices).toEqual([])
    expect(result.current.activeLoadingServiceId).toBe(null)

    const state1 = result.current.getLoadingState(mockServices[0])
    expect(state1.any).toBe(false)
    expect(state1.check).toBe(false)
    expect(state1.count).toBe(0)
  })

  it('should track loading state for trigger check', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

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
      resolveCheck()
      await promise
    })

    expect(result.current.isLoading('check-1')).toBe(false)
    expect(result.current.isServiceLoading(1)).toBe(false)
    expect(result.current.allLoadingServices).not.toContain(1)
    expect(mockToast).toHaveBeenCalledWith(
      expect.stringContaining('已触发'),
      'success'
    )
  })

  it('should prevent duplicate operations', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

    let resolveCheck
    mockApi.post.mockImplementationOnce(() => {
      return new Promise(resolve => {
        resolveCheck = () => resolve({ success: true })
      })
    })

    await act(async () => {
      const promise1 = result.current.handleTriggerCheck(mockServices[0])
      const promise2 = result.current.handleTriggerCheck(mockServices[0])
      resolveCheck()
      await promise1
      await promise2
    })

    expect(mockApi.post).toHaveBeenCalledTimes(1)
  })

  it('should handle quick maintenance action', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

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

  it('should track separate loading states for different services', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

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

      resolve1()
      await p1
    })

    expect(result.current.isServiceLoading(1)).toBe(false)
    expect(result.current.isServiceLoading(2)).toBe(true)

    await act(async () => {
      resolve2()
    })

    expect(result.current.allLoadingServices).toHaveLength(0)
  })

  it('should getLoadingState return correct state for each action', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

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

      resolveClone()
      await promise
    })

    const stateAfter = result.current.getLoadingState(mockServices[0])
    expect(stateAfter.any).toBe(false)
    expect(stateAfter.isActive).toBe(false)
  })

  it('should require confirmation for delete and only proceed if confirmed', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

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

  it('clearAllLoading should reset all states', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

    mockApi.post.mockImplementationOnce(() => new Promise(() => {}))

    await act(async () => {
      result.current.handleTriggerCheck(mockServices[0])
    })

    expect(result.current.allLoadingServices).not.toHaveLength(0)

    act(() => {
      result.current.clearAllLoading()
    })

    expect(result.current.allLoadingServices).toHaveLength(0)
    expect(result.current.activeLoadingServiceId).toBe(null)
    expect(result.current.isServiceLoading(1)).toBe(false)
  })

  it('should handle API errors gracefully', async () => {
    const { result } = renderHook(() => useServiceActions({
      services: mockServices,
      maintenance: mockMaintenance,
      fetchServices: mockFetchServices,
      fetchMaintenance: mockFetchMaintenance,
      onToast: mockToast,
      onConfirm: mockConfirm
    }))

    mockApi.post.mockRejectedValueOnce(new Error('Network error'))

    await act(async () => {
      await result.current.handleTriggerCheck(mockServices[0])
    })

    expect(result.current.isLoading('check-1')).toBe(false)
    expect(mockToast).toHaveBeenCalledWith('Network error', 'error')
  })
})
