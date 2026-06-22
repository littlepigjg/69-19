import React, { useState, useMemo, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../App.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import Modal from '../components/Modal.jsx'
import MiniAvailabilityBars from '../components/MiniAvailabilityBars.jsx'
import { AvailabilityTrendChart, HourSelector } from '../components/Charts.jsx'
import { formatRelativeTime } from '../lib/utils'
import { useContextMenu } from '../components/ContextMenu.jsx'
import { useToast } from '../components/Toast.jsx'
import { useConfirm } from '../components/ConfirmDialog.jsx'
import useApi from '../hooks/useApi'

function ServiceCard({ service, onClick, selected, onContextMenu, menuServiceId }) {
  const longPressTimer = useRef(null)
  const isLongPress = useRef(false)

  const handleTouchStart = (e) => {
    isLongPress.current = false
    longPressTimer.current = setTimeout(() => {
      isLongPress.current = true
      onContextMenu?.(e, service)
    }, 500)
  }

  const handleTouchMove = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  const handleTouchEnd = (e) => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
    if (isLongPress.current) {
      e.preventDefault()
    }
  }

  const handleContextMenu = (e) => {
    e.preventDefault()
    onContextMenu?.(e, service)
  }

  const handleClick = (e) => {
    if (!isLongPress.current) {
      onClick?.(e)
    }
    isLongPress.current = false
  }
  const statusColor = {
    up: '#10b981', down: '#ef4444', maintenance: '#f59e0b', unknown: '#9ca3af'
  }[service.summary?.status] || '#9ca3af'

  const avail = service.summary?.availability ?? 0
  const availColor = avail >= 99 ? '#059669' : avail >= 95 ? '#d97706' : '#dc2626'

  useEffect(() => {
    return () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current)
      }
    }
  }, [])

  return (
    <div
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        background: '#fff', borderRadius: 14, padding: 20,
        border: selected ? `2px solid ${statusColor}` : '2px solid transparent',
        boxShadow: menuServiceId === service.id
          ? `0 4px 20px ${statusColor}55`
          : selected
            ? `0 4px 20px ${statusColor}33`
            : '0 1px 3px rgba(0,0,0,0.06)',
        cursor: 'pointer', transition: 'all 0.2s',
        minWidth: 280, flex: '1 1 320px',
        transform: menuServiceId === service.id ? 'translateY(-2px)' : 'none'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{service.name}</h3>
          <div style={{ fontSize: 12, color: '#6b7280', fontFamily: 'monospace' }}>
            {service.type.toUpperCase()} · {service.target}{service.type === 'tcp' && service.port ? `:${service.port}` : ''}
          </div>
        </div>
        <StatusBadge status={service.summary?.status} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
        <div style={{ background: '#f9fafb', padding: 10, borderRadius: 8 }}>
          <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>可用率</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: availColor }}>
            {avail.toFixed(2)}%
          </div>
        </div>
        <div style={{ background: '#f9fafb', padding: 10, borderRadius: 8 }}>
          <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>平均响应</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#4f46e5' }}>
            {service.summary?.avgResponseTime || 0}ms
          </div>
        </div>
      </div>

      <MiniAvailabilityBars serviceId={service.id} />

      {service.summary?.lastCheck && (
        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 10 }}>
          上次检测: {formatRelativeTime(service.summary.lastCheck)}
        </div>
      )}
    </div>
  )
}

function ServiceDetailPanel({ service, onClose }) {
  const [hours, setHours] = useState(24)

  if (!service) return null

  return (
    <Modal title={`${service.name} - 详情`} onClose={onClose} width={960}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <StatusBadge status={service.summary?.status} size="lg" />
        <div style={{ flex: 1 }} />
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 12,
        marginBottom: 24
      }}>
        <StatBox label="服务类型" value={service.type.toUpperCase()} />
        <StatBox
          label="目标地址"
          value={`${service.target}${service.type === 'tcp' && service.port ? `:${service.port}` : ''}`}
          mono
        />
        <StatBox
          label="检测方法"
          value={service.type === 'tcp' ? 'TCP连接' : `${service.method} ${service.expectedStatus}`}
        />
        <StatBox label="检测间隔" value={`${service.interval_seconds}秒`} />
        <StatBox label="超时时间" value={`${service.timeout_ms}ms`} />
        <StatBox
          label="检测次数"
          value={`${service.summary?.successfulChecks || 0}/${service.summary?.totalChecks || 0}`}
        />
      </div>

      <div style={{ marginBottom: 16 }}>
        <HourSelector value={hours} onChange={setHours} />
      </div>

      <AvailabilityTrendChart serviceId={service.id} hours={hours} />

      {service.summary?.error_message && (
        <div style={{
          marginTop: 16, padding: 12,
          background: '#fef2f2', borderRadius: 8, border: '1px solid #fecaca'
        }}>
          <div style={{ fontSize: 12, color: '#991b1b', fontWeight: 600, marginBottom: 4 }}>
            最新错误信息
          </div>
          <div style={{
            fontSize: 13, color: '#7f1d1d',
            fontFamily: 'monospace', wordBreak: 'break-all'
          }}>
            {service.summary.error_message}
          </div>
        </div>
      )}
    </Modal>
  )
}

function StatBox({ label, value, mono }) {
  return (
    <div style={{ background: '#f9fafb', padding: 14, borderRadius: 10 }}>
      <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>{label}</div>
      <div style={{
        fontSize: 15, fontWeight: 600,
        fontFamily: mono ? 'monospace' : 'inherit',
        wordBreak: 'break-all'
      }}>{value}</div>
    </div>
  )
}

export default function StatusPage() {
  const { services, fetchServices, maintenance, fetchMaintenance, lastUpdate, isConnected, connectionState } = useApp()
  const [selected, setSelected] = useState(null)
  const [menuServiceId, setMenuServiceId] = useState(null)
  const [loadingAction, setLoadingAction] = useState(null)
  const navigate = useNavigate()
  const { show: showMenu, hide: hideMenu, ContextMenuComponent } = useContextMenu()
  const { show: showToast, ToastComponent } = useToast()
  const { confirm, setLoading: setConfirmLoading, ConfirmDialogComponent } = useConfirm()
  const { post, put, del } = useApi('/api')

  const currentService = menuServiceId ? services.find(s => s.id === menuServiceId) : null
  const isMaintenance = currentService?.summary?.status === 'maintenance'

  const handleTriggerCheck = async (service) => {
    setLoadingAction(`check-${service.id}`)
    try {
      await post(`/services/${service.id}/check`)
      showToast(`已触发「${service.name}」检测`, 'success')
      setTimeout(fetchServices, 2000)
    } catch (e) {
      showToast(e.message || '触发失败', 'error')
    } finally {
      setLoadingAction(null)
      hideMenu()
    }
  }

  const handleQuickMaintenance = async (service, minutes) => {
    setLoadingAction(`maint-${service.id}`)
    try {
      await post('/maintenance/quick', { service_id: service.id, minutes })
      await fetchMaintenance()
      await fetchServices()
      showToast(`已设置 ${minutes} 分钟维护窗口`, 'success')
    } catch (e) {
      showToast(e.message || '创建失败', 'error')
    } finally {
      setLoadingAction(null)
      hideMenu()
    }
  }

  const handleExitMaintenance = async (service) => {
    setLoadingAction(`exit-maint-${service.id}`)
    try {
      const activeMaint = maintenance.filter(m =>
        m.service_id === service.id && m.active &&
        new Date(m.start_time) <= new Date() && new Date(m.end_time) >= new Date()
      )
      for (const m of activeMaint) {
        await put(`/maintenance/${m.id}`, { active: 0 })
      }
      await fetchMaintenance()
      await fetchServices()
      showToast('已退出维护模式', 'success')
    } catch (e) {
      showToast(e.message || '操作失败', 'error')
    } finally {
      setLoadingAction(null)
      hideMenu()
    }
  }

  const handleViewDetail = (service) => {
    setSelected(service.id)
    hideMenu()
  }

  const handleEditConfig = (service) => {
    navigate(`/admin?edit=${service.id}`)
    hideMenu()
  }

  const handleCloneService = async (service) => {
    setLoadingAction(`clone-${service.id}`)
    try {
      const cloneData = {
        ...service,
        name: `${service.name} (副本)`,
        id: undefined
      }
      delete cloneData.id
      delete cloneData.summary
      await post('/services', cloneData)
      await fetchServices()
      showToast(`已克隆「${service.name}」`, 'success')
    } catch (e) {
      showToast(e.message || '克隆失败', 'error')
    } finally {
      setLoadingAction(null)
      hideMenu()
    }
  }

  const handleDeleteService = async (service) => {
    const ok = await confirm({
      title: '确认删除',
      message: `确定要删除服务「${service.name}」吗？此操作不可恢复。`,
      confirmText: '删除',
      danger: true
    })
    if (!ok) {
      hideMenu()
      return
    }

    setConfirmLoading(true)
    try {
      await del(`/services/${service.id}`)
      await fetchServices()
      showToast(`已删除「${service.name}」`, 'success')
      if (selected === service.id) {
        setSelected(null)
      }
    } catch (e) {
      showToast(e.message || '删除失败', 'error')
    } finally {
      setConfirmLoading(false)
      hideMenu()
    }
  }

  const buildMenuItems = (service) => {
    const items = [
      {
        label: '立即检测',
        icon: '⟳',
        shortcut: 'R',
        onClick: () => handleTriggerCheck(service),
        loading: loadingAction === `check-${service.id}`,
        color: 'primary'
      },
      isMaintenance
        ? {
            label: '退出维护',
            icon: '▶',
            shortcut: 'M',
            onClick: () => handleExitMaintenance(service),
            loading: loadingAction === `exit-maint-${service.id}`,
            color: 'success'
          }
        : {
            label: '进入维护模式',
            icon: '⚙',
            shortcut: 'M',
            onClick: () => handleQuickMaintenance(service, 60),
            loading: loadingAction === `maint-${service.id}`,
            color: 'warning'
          },
      { divider: true },
      {
        label: '查看详情',
        icon: 'ℹ',
        shortcut: 'D',
        onClick: () => handleViewDetail(service),
        color: 'default'
      },
      {
        label: '编辑配置',
        icon: '✎',
        shortcut: 'E',
        onClick: () => handleEditConfig(service),
        color: 'primary'
      },
      {
        label: '克隆服务',
        icon: '⎘',
        shortcut: 'C',
        onClick: () => handleCloneService(service),
        loading: loadingAction === `clone-${service.id}`,
        color: 'default'
      },
      { divider: true },
      {
        label: '删除服务',
        icon: '✕',
        shortcut: 'Del',
        onClick: () => handleDeleteService(service),
        color: 'danger'
      }
    ]
    return items
  }

  const handleContextMenu = (e, service) => {
    setMenuServiceId(service.id)
    showMenu(e, buildMenuItems(service))
  }

  const counts = useMemo(() => {
    let up = 0, down = 0, maint = 0, unk = 0
    for (const s of services) {
      const st = s.summary?.status
      if (st === 'up') up++
      else if (st === 'down') down++
      else if (st === 'maintenance') maint++
      else unk++
    }
    return { up, down, maint, unk, total: services.length }
  }, [services])

  const selectedService = selected ? services.find(s => s.id === selected) : null

  const connBadge = {
    idle: { bg: '#f3f4f6', text: '#6b7280', label: '未连接' },
    connecting: { bg: '#dbeafe', text: '#2563eb', label: '连接中...' },
    reconnecting: { bg: '#fef3c7', text: '#92400e', label: '重连中...' },
    open: { bg: '#d1fae5', text: '#065f46', label: '实时已连接' },
    closed: { bg: '#fee2e2', text: '#991b1b', label: '连接已断开' }
  }[connectionState] || { bg: '#f3f4f6', text: '#6b7280', label: '未知' }

  return (
    <div>
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16
      }}>
        <div>
          <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 4 }}>服务状态总览</h2>
          <p style={{ color: '#6b7280', fontSize: 14 }}>
            共 <b style={{ color: '#1f2937' }}>{counts.total}</b> 个服务
            {counts.down > 0 && <span style={{ color: '#dc2626', marginLeft: 12 }}>· {counts.down} 个故障</span>}
            {counts.maint > 0 && <span style={{ color: '#d97706', marginLeft: 12 }}>· {counts.maint} 个维护中</span>}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px',
            background: connBadge.bg, color: connBadge.text,
            borderRadius: 999, fontSize: 13, fontWeight: 500
          }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: isConnected ? '#10b981' : '#9ca3af',
              animation: !isConnected ? 'pulse 2s infinite' : 'none'
            }} />
            {connBadge.label}
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <CountBadge label="正常" value={counts.up} color="#10b981" />
            <CountBadge label="故障" value={counts.down} color="#ef4444" danger />
            <CountBadge label="维护" value={counts.maint} color="#f59e0b" />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        {services.length === 0 && (
          <div style={{
            background: '#fff', borderRadius: 14, padding: 60, textAlign: 'center',
            width: '100%', color: '#6b7280'
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📡</div>
            <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: '#1f2937' }}>
              暂无监控服务
            </div>
            <div style={{ marginBottom: 20 }}>请前往「管理配置」页面添加要监控的服务端点</div>
            <Link to="/admin" style={{
              display: 'inline-block', padding: '10px 20px',
              background: '#6366f1', color: '#fff', borderRadius: 8, fontWeight: 600
            }}>添加服务</Link>
          </div>
        )}
        {services.map(svc => (
          <ServiceCard
            key={svc.id}
            service={svc}
            selected={selected === svc.id}
            onClick={() => setSelected(selected === svc.id ? null : svc.id)}
            onContextMenu={handleContextMenu}
            menuServiceId={menuServiceId}
          />
        ))}
      </div>

      {selectedService && (
        <ServiceDetailPanel
          service={selectedService}
          onClose={() => setSelected(null)}
        />
      )}

      {lastUpdate && (
        <div style={{ textAlign: 'center', marginTop: 32, color: '#9ca3af', fontSize: 12 }}>
          数据更新于 {new Date(lastUpdate).toLocaleString('zh-CN')} · 状态变化实时推送
        </div>
      )}

      {ContextMenuComponent}
      {ToastComponent}
      {ConfirmDialogComponent}
    </div>
  )
}

function CountBadge({ label, value, color, danger }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8,
      padding: '10px 16px', background: '#fff',
      borderRadius: 10, border: '1px solid #e5e7eb'
    }}>
      <span style={{ width: 10, height: 10, borderRadius: '50%', background: color }} />
      <div>
        <div style={{ fontSize: 10, color: '#6b7280' }}>{label}</div>
        <div style={{ fontWeight: 700, color: danger ? '#dc2626' : '#1f2937' }}>{value}</div>
      </div>
    </div>
  )
}
