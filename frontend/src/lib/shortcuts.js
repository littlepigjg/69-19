export const SHORTCUT_KEYS = {
  REFRESH: 'r',
  MAINTENANCE: 'm',
  DETAIL: 'd',
  EDIT: 'e',
  CLONE: 'c',
  DELETE: 'delete',
  ESCAPE: 'escape',
  ENTER: 'enter',
  ARROW_UP: 'arrowup',
  ARROW_DOWN: 'arrowdown'
}

export const SHORTCUT_LABELS = {
  r: 'R 刷新',
  m: 'M 维护',
  d: 'D 详情',
  e: 'E 编辑',
  c: 'C 克隆',
  delete: 'Del 删除',
  backspace: '⌫ 删除',
  escape: 'ESC 关闭',
  enter: 'Enter 确认',
  arrowup: '↑ 上移',
  arrowdown: '↓ 下移'
}

export const USER_SHORTCUT_KEYS = ['r', 'm', 'd', 'e', 'c', 'delete']

export function normalizeKey(key) {
  if (!key) return ''
  const k = key.toLowerCase()
  if (k === 'delete' || k === 'backspace') return 'delete'
  return k
}

export function matchShortcut(eventKey, shortcut) {
  if (!eventKey || !shortcut) return false
  const normEvent = normalizeKey(eventKey)
  const normShort = normalizeKey(shortcut)
  return normEvent === normShort
}

export function formatShortcut(shortcut) {
  if (!shortcut) return ''
  const norm = normalizeKey(shortcut)
  return SHORTCUT_LABELS[norm] || shortcut.toUpperCase()
}
