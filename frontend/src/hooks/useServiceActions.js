import { useState, useCallback, useMemo, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import useApi from './useApi'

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
  const loadingSetRef = useRef(new Set())
  const activeServiceIdRef = useRef(null)
  const rerender = useCallback(() => forceUpdate(n => n + 1), [])

  const setLoading = useCallback((actionKey, isLoading, serviceId = null) => {
    const set = loadingSetRef.current
    const hadKey = set.has(actionKey)

    if (isLoading) {
      set.add(actionKey)
    } else {
      set.delete(actionKey)
    }

    if (serviceId !== null) {
      if (isLoading && !hadKey) {
        if (activeServiceIdRef.current === null) {
          activeServiceIdRef.current = serviceId
        }
      } else if (!isLoading && hadKey) {
        const hasOtherForService = Array.from(set).some(
          k => k.endsWith(`-${serviceId}`)
        )
        if (!hasOtherForService && activeServiceIdRef.current === serviceId) {
          activeServiceIdRef.current = null
        }
      }
    }

    if (hadKey !== isLoading) {
      rerender()
    }
  }, [rerender])

  const isLoading = useCallback((actionKey) => {
    return loadingSetRef.current.has(actionKey)
  }, [])

  const getServiceLoadingCount = useCallback((serviceId) => {
    const prefixes = ['check-', 'maint-', 'exit-maint-', 'clone-', 'delete-']
    let count = 0
    for (const prefix of prefixes) {
      if (loadingSetRef.current.has(`${prefix}${serviceId}`)) count++
    }
    return count
  }, [])

  const isServiceLoading = useCallback((serviceId) => {
    return getServiceLoadingCount(serviceId) > 0
  }, [getServiceLoadingCount])

  const clearAllLoading = useCallback(() => {
    loadingSetRef.current.clear()
    activeServiceIdRef.current = null
    rerender()
  }, [rerender])

  const handleTriggerCheck = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `check-${service.id}`
    if (isLoading(actionKey)) {
      onComplete?.()
      return
    }
    setLoading(actionKey, true, service.id)
    try {
      await post(`/services/${service.id}/check`)
      onToast?.(`已触发「${service.name}」检测`, 'success')
      setTimeout(fetchServices, 2000)
    } catch (e) {
      onToast?.(e.message || '触发失败', 'error')
    } finally {
      setLoading(actionKey, false, service.id)
      onComplete?.()
    }
  }, [post, fetchServices, onToast, setLoading, isLoading])

  const handleQuickMaintenance = useCallback(async (service, minutes, { onComplete } = {}) => {
    const actionKey = `maint-${service.id}`
    if (isLoading(actionKey)) {
      onComplete?.()
      return
    }
    setLoading(actionKey, true, service.id)
    try {
      await post('/maintenance/quick', { service_id: service.id, minutes })
      await fetchMaintenance?.()
      await fetchServices?.()
      onToast?.(`已设置 ${minutes} 分钟维护窗口`, 'success')
    } catch (e) {
      onToast?.(e.message || '创建失败', 'error')
    } finally {
      setLoading(actionKey, false, service.id)
      onComplete?.()
    }
  }, [post, fetchMaintenance, fetchServices, onToast, setLoading, isLoading])

  const handleExitMaintenance = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `exit-maint-${service.id}`
    if (isLoading(actionKey)) {
      onComplete?.()
      return
    }
    setLoading(actionKey, true, service.id)
    try {
      const now = new Date()
      const activeMaint = maintenance?.filter(m =>
        m.service_id === service.id && m.active &&
        new Date(m.start_time) <= now && new Date(m.end_time) >= now
      ) || []
      for (const m of activeMaint) {
        await put(`/maintenance/${m.id}`, { active: 0 })
      }
      await fetchMaintenance?.()
      await fetchServices?.()
      onToast?.('已退出维护模式', 'success')
    } catch (e) {
      onToast?.(e.message || '操作失败', 'error')
    } finally {
      setLoading(actionKey, false, service.id)
      onComplete?.()
    }
  }, [maintenance, put, fetchMaintenance, fetchServices, onToast, setLoading, isLoading])

  const handleEditConfig = useCallback((service, { onComplete } = {}) => {
    navigate(`/admin?edit=${service.id}`)
    onComplete?.()
  }, [navigate])

  const handleCloneService = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `clone-${service.id}`
    if (isLoading(actionKey)) {
      onComplete?.()
      return
    }
    setLoading(actionKey, true, service.id)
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
    } finally {
      setLoading(actionKey, false, service.id)
      onComplete?.()
    }
  }, [post, fetchServices, onToast, setLoading, isLoading])

  const handleDeleteService = useCallback(async (service, { onComplete } = {}) => {
    const actionKey = `delete-${service.id}`
    if (isLoading(actionKey)) {
      onComplete?.()
      return
    }

    const confirmed = await onConfirm?.({
      title: '确认删除',
      message: `确定要删除服务「${service.name}」吗？此操作不可恢复。`,
      confirmText: '删除',
      danger: true
    })

    if (!confirmed) {
      onComplete?.()
      return
    }

    setLoading(actionKey, true, service.id)
    try {
      await del(`/services/${service.id}`)
      await fetchServices?.()
      onToast?.(`已删除「${service.name}」`, 'success')
    } catch (e) {
      onToast?.(e.message || '删除失败', 'error')
    } finally {
      setLoading(actionKey, false, service.id)
      onComplete?.()
    }
  }, [del, fetchServices, onToast, onConfirm, setLoading, isLoading])

  const getLoadingState = useCallback((service) => {
    return {
      check: isLoading(`check-${service.id}`),
      maint: isLoading(`maint-${service.id}`),
      exitMaint: isLoading(`exit-maint-${service.id}`),
      clone: isLoading(`clone-${service.id}`),
      delete: isLoading(`delete-${service.id}`),
      any: isLoading(`check-${service.id}`) ||
           isLoading(`maint-${service.id}`) ||
           isLoading(`exit-maint-${service.id}`) ||
           isLoading(`clone-${service.id}`) ||
           isLoading(`delete-${service.id}`),
      count: getServiceLoadingCount(service.id),
      isActive: activeServiceIdRef.current === service.id
    }
  }, [isLoading, getServiceLoadingCount])

  const computeAllLoadingServices = useCallback(() => {
    const serviceIds = new Set()
    for (const key of loadingSetRef.current) {
      const match = key.match(/-(\d+)$/)
      if (match) serviceIds.add(parseInt(match[1], 10))
    }
    return Array.from(serviceIds)
  }, [])

  useEffect(() => {
    return () => {
      loadingSetRef.current.clear()
      activeServiceIdRef.current = null
    }
  }, [])

  return {
    isLoading,
    isServiceLoading,
    getServiceLoadingCount,
    getLoadingState,
    clearAllLoading,
    get activeLoadingServiceId() {
      return activeServiceIdRef.current
    },
    get allLoadingServices() {
      return computeAllLoadingServices()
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
