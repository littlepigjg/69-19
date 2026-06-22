import React from 'react'
import { Button } from './Form.jsx'
import Modal from './Modal.jsx'

export function ConfirmDialog({
  visible,
  title = '确认操作',
  message,
  confirmText = '确认',
  cancelText = '取消',
  onConfirm,
  onCancel,
  danger = false,
  loading = false
}) {
  if (!visible) return null

  return (
    <Modal
      title={title}
      onClose={onCancel}
      width={420}
      actions={
        <>
          <Button onClick={onCancel} disabled={loading}>
            {cancelText}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={loading}
            icon={loading ? '⏳' : undefined}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div style={{
        fontSize: 14,
        color: '#4b5563',
        lineHeight: 1.6,
        padding: '8px 0'
      }}>
        {message}
      </div>
    </Modal>
  )
}

export function useConfirm() {
  const [state, setState] = React.useState({
    visible: false,
    title: '确认操作',
    message: '',
    confirmText: '确认',
    cancelText: '取消',
    danger: false,
    loading: false,
    onConfirm: null,
    onCancel: null
  })

  const confirm = React.useCallback((options) => {
    return new Promise((resolve) => {
      setState({
        visible: true,
        title: options.title || '确认操作',
        message: options.message || '',
        confirmText: options.confirmText || '确认',
        cancelText: options.cancelText || '取消',
        danger: options.danger || false,
        loading: false,
        onConfirm: () => resolve(true),
        onCancel: () => resolve(false)
      })
    })
  }, [])

  const handleConfirm = React.useCallback(() => {
    state.onConfirm?.()
    setState(s => ({ ...s, visible: false }))
  }, [state.onConfirm])

  const handleCancel = React.useCallback(() => {
    state.onCancel?.()
    setState(s => ({ ...s, visible: false }))
  }, [state.onCancel])

  const setLoading = React.useCallback((loading) => {
    setState(s => ({ ...s, loading }))
  }, [])

  return {
    confirm,
    setLoading,
    ConfirmDialogComponent: (
      <ConfirmDialog
        visible={state.visible}
        title={state.title}
        message={state.message}
        confirmText={state.confirmText}
        cancelText={state.cancelText}
        danger={state.danger}
        loading={state.loading}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    )
  }
}

export default ConfirmDialog
