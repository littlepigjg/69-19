import { useState, useCallback, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import useApi from './useApi'

const KEY_PREFIXES = ['check-', 'maint-', 'exit-maint-', 'clone-', 'delete-']

export function useServiceActions({
  services,
  maintenance,
  fetchServices,
  fetchMaintenance,
  onToast,
  onConfirm
}) {
  const [, forceUpdate] = useState(0)
  const navigate = useNavigate()
  const { post, put, del } = useApi('/api')

  const mountedRef = useRef(true)
  const loadingSetRef = useRef(new Set())
  const activeServiceIdRef = useRef(null)
  const operationLocksRef = useRef(new Map())
  const listenersRef = useRef(new Set())
  const pendingPromisesRef = useRef(new Map())

  const rerender = useCallback(() => {
    if (mountedRef.current) {
      forceUpdate(n => n + 1)
    }
  }, [])

  const notifyListeners = useCallback(() => {
    for (const fn of listenersRef.current) {
      try { fn() } catch (_) {}
    }
  }, [])

  const subscribe = useCallback((fn) => {
    listenersRef.current.add(fn)
    return () => listenersRef.current.delete(fn)
  }, [])

  const setLoading = useCallback((actionKey, isLoading, serviceId = null) => {
    if (!mountedRef.current) return

    const set = loadingSetRef.current
    const hadKey = set.has(actionKey)
    if (hadKey === isLoading) return

    if (isLoading) {
      set.add(actionKey)
    } else {
      set.delete(actionKey)
    }

    if (serviceId !== null) {
      if (isLoading) {
        if (activeServiceIdRef.current === null) {
          activeServiceIdRef.current = serviceId
        }
      } else {
        const hasOtherForService = Array.from(set).some(
          k => k.endsWith(`-${serviceId}`)
        )
        if (!hasOtherForService && activeServiceIdRef.current === serviceId) {
          activeServiceIdRef.current = null
        }
      }
    }

    rerender()
    notifyListeners()
  }, [rerender, notifyListeners])

  const acquireLock = useCallback((lockKey) => {
    if (operationLocksRef.current.get(lockKey)) return false
    operationLocksRef.current.set(lockKey, true)
    return true
  }, [])

  const releaseLock = useCallback((lockKey) => {
    operationLocksRef.current.delete(lockKey)
  }, [])

  const isLoading = useCallback((actionKey) => {
    return loadingSetRef.current.has(actionKey)
  }, [])

  const getServiceLoadingCount = useCallback((serviceId) => {
    let count = 0
    for (const prefix of KEY_PREFIXES) {
      if (loadingSetRef.current.has(`${prefix}${serviceId}`)) count++
    }
    return count
  }, [])

  const isServiceLoading = useCallback((serviceId) => {
    return getServiceLoadingCount(serviceId) > 0
  }, [getServiceLoadingCount])

  const getTotalLoadingCount = useCallback(() => {
    return loadingSetRef.current.size
  }, [])

  const isAnyLoading = useCallback(() => {
    return loadingSetRef.current.size > 0
  }, [])

  const clearAllLoading = useCallback(() => {
    loadingSetRef.current.clear()
    activeServiceIdRef.current = null
    operationLocksRef.current.clear()
    for (const abort of pendingPromisesRef.current.values()) {
      try { abort() } catch (_) {}
    }
    pendingPromisesRef.current.clear()
    rerender()
    notifyListeners()
  }, [rerender, notifyListeners])

  const safeCall = useCallback(async (actionKey, serviceId, fn) => {
    if (!acquireLock(actionKey)) return false
    try {
      setLoading(actionKey, true, serviceId)
      await fn()
    } finally {
      setLoading(actionKey, false, serviceId)
      releaseLock(actionKey)
    }
    return true
  }, [acquireLock, setLoading, releaseLock])

  const handleTriggerCheck = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `check-${service.id}`
    const ok = await safeCall(actionKey, service.id, async () => {
      try {
        await post(`/services/${service.id}/check`)
        onToast?.(`已触发「${service.name}」检测`, 'success')
        setTimeout(() => fetchServices?.(), 2000)
      } catch (e) {
        onToast?.(e.message || '触发失败', 'error')
      }
    })
    onComplete?.()
    return ok
  }, [post, fetchServices, onToast, safeCall])

  const handleQuickMaintenance = useCallback(async (service, minutes, { onComplete } = {}) => {
    const actionKey = `maint-${service.id}`
    const ok = await safeCall(actionKey, service.id, async () => {
      try {
        await post('/maintenance/quick', { service_id: service.id, minutes })
        await fetchMaintenance?.()
        await fetchServices?.()
        onToast?.(`已设置 ${minutes} 分钟维护窗口`, 'success')
      } catch (e) {
        onToast?.(e.message || '创建失败', 'error')
      }
    })
    onComplete?.()
    return ok
  }, [post, fetchMaintenance, fetchServices, onToast, safeCall])

  const handleExitMaintenance = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `exit-maint-${service.id}`
    const ok = await safeCall(actionKey, service.id, async () => {
      try {
        const now = new Date()
        const activeMaint = (maintenance || []).filter(m =>
          m.service_id === service.id && m.active &&
          new Date(m.start_time) <= now && new Date(m.end_time) >= now
        )
        for (const m of activeMaint) {
          await put(`/maintenance/${m.id}`, { active: 0 })
        }
        await fetchMaintenance?.()
        await fetchServices?.()
        onToast?.('已退出维护模式', 'success')
      } catch (e) {
        onToast?.(e.message || '操作失败', 'error')
      }
    })
    onComplete?.()
    return ok
  }, [maintenance, put, fetchMaintenance, fetchServices, onToast, safeCall])

  const handleEditConfig = useCallback((service, { onComplete } = {}) => {
    navigate(`/admin?edit=${service.id}`)
    onComplete?.()
    return true
  }, [navigate])

  const handleCloneService = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `clone-${service.id}`
    const ok = await safeCall(actionKey, service.id, async () => {
      try {
        const cloneData = { ...service }
        delete cloneData.id
        delete cloneData.summary
        cloneData.name = `${service.name} (副本)`
        await post('/services', cloneData)
        await fetchServices?.()
        onToast?.(`已克隆「${service.name}」`, 'success')
      } catch (e) {
        onToast?.(e.message || '克隆失败', 'error')
      }
    })
    onComplete?.()
    return ok
  }, [post, fetchServices, onToast, safeCall])

  const handleDeleteService = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `delete-${service.id}`
    if (operationLocksRef.current.get(actionKey)) {
      onComplete?.()
      return false
    }

    let confirmed = false
    try {
      confirmed = !!(await onConfirm?.({
        title: '确认删除',
        message: `确定要删除服务「${service.name}」吗？此操作不可恢复。`,
        confirmText: '删除',
        danger: true
      }))
    } catch (_) {
      confirmed = false
    }

    if (!confirmed) {
      onComplete?.()
      return false
    }

    const ok = await safeCall(actionKey, service.id, async () => {
      try {
        await del(`/services/${service.id}`)
        await fetchServices?.()
        onToast?.(`已删除「${service.name}」`, 'success')
      } catch (e) {
        onToast?.(e.message || '删除失败', 'error')
      }
    })
    onComplete?.()
    return ok
  }, [del, fetchServices, onToast, onConfirm, safeCall])

  const getLoadingState = useCallback((service) => {
    const check = isLoading(`check-${service.id}`)
    const maint = isLoading(`maint-${service.id}`)
    const exitMaint = isLoading(`exit-maint-${service.id}`)
    const clone = isLoading(`clone-${service.id}`)
    const delState = isLoading(`delete-${service.id}`)
    return {
      check, maint, exitMaint, clone, delete: delState,
      any: check || maint || exitMaint || clone || delState,
      count: getServiceLoadingCount(service.id),
      isActive: activeServiceIdRef.current === service.id,
      activeLabel: check ? '检测中'
        : maint ? '设置维护中'
          : exitMaint ? '退出维护中'
            : clone ? '克隆中'
              : delState ? '删除中' : null
    }
  }, [isLoading, getServiceLoadingCount])

  const getAllLoadingServices = useCallback(() => {
    const serviceIds = new Set()
    for (const key of loadingSetRef.current) {
      const match = key.match(/-(\d+)$/)
      if (match) serviceIds.add(parseInt(match[1], 10))
    }
    return Array.from(serviceIds)
  }, [])

  const getActiveLoadingInfo = useCallback(() => {
    const sid = activeServiceIdRef.current
    if (sid == null) return null
    const state = getLoadingState({ id: sid })
    return { serviceId: sid, label: state.activeLabel }
  }, [getLoadingState])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearAllLoading()
      listenersRef.current.clear()
    }
  }, [clearAllLoading])

  return {
    isLoading,
    isServiceLoading,
    isAnyLoading,
    getServiceLoadingCount,
    getTotalLoadingCount,
    getLoadingState,
    clearAllLoading,
    subscribe,
    get activeLoadingServiceId() {
      return activeServiceIdRef.current
    },
    get allLoadingServices() {
      return getAllLoadingServices()
    },
    get activeLoadingInfo() {
      return getActiveLoadingInfo()
    },
    handleTriggerCheck,
    handleQuickMaintenance,
    handleExitMaintenance,
    handleEditConfig,
    handleCloneService,
    handleDeleteService
  }
}

export default useServiceActions
