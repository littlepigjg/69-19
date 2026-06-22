import { describe, it, expect } from 'vitest'
import {
  SHORTCUT_KEYS,
  SHORTCUT_LABELS,
  normalizeKey,
  matchShortcut,
  formatShortcut
} from '../lib/shortcuts'

describe('lib/shortcuts', () => {
  describe('SHORTCUT_KEYS constants', () => {
    it('should define all required shortcut keys', () => {
      expect(SHORTCUT_KEYS).toMatchObject({
        REFRESH: 'r',
        MAINTENANCE: 'm',
        DETAIL: 'd',
        EDIT: 'e',
        CLONE: 'c',
        DELETE: 'delete'
      })
    })
  })

  describe('normalizeKey', () => {
    it('should convert to lowercase', () => {
      expect(normalizeKey('R')).toBe('r')
      expect(normalizeKey('Delete')).toBe('delete')
      expect(normalizeKey('M')).toBe('m')
    })

    it('should map Backspace to delete', () => {
      expect(normalizeKey('Backspace')).toBe('delete')
      expect(normalizeKey('backspace')).toBe('delete')
    })

    it('should handle Delete key correctly', () => {
      expect(normalizeKey('Delete')).toBe('delete')
      expect(normalizeKey('delete')).toBe('delete')
    })

    it('should handle empty and falsy values', () => {
      expect(normalizeKey('')).toBe('')
      expect(normalizeKey(null)).toBe('')
      expect(normalizeKey(undefined)).toBe('')
    })
  })

  describe('matchShortcut', () => {
    it('should match single letter keys case-insensitively', () => {
      expect(matchShortcut('R', 'r')).toBe(true)
      expect(matchShortcut('r', 'R')).toBe(true)
      expect(matchShortcut('e', 'e')).toBe(true)
      expect(matchShortcut('E', 'e')).toBe(true)
    })

    it('should match Delete key with "delete" shortcut', () => {
      expect(matchShortcut('Delete', 'delete')).toBe(true)
      expect(matchShortcut('delete', 'DELETE')).toBe(true)
    })

    it('should match Backspace key with "delete" shortcut', () => {
      expect(matchShortcut('Backspace', 'delete')).toBe(true)
    })

    it('should return false for non-matching keys', () => {
      expect(matchShortcut('a', 'r')).toBe(false)
      expect(matchShortcut('s', 'delete')).toBe(false)
    })

    it('should handle falsy values gracefully', () => {
      expect(matchShortcut(null, 'r')).toBe(false)
      expect(matchShortcut('r', undefined)).toBe(false)
      expect(matchShortcut('', '')).toBe(false)
    })
  })

  describe('formatShortcut', () => {
    it('should format single letter shortcuts with description', () => {
      expect(formatShortcut('r')).toBe('R 刷新')
      expect(formatShortcut('R')).toBe('R 刷新')
      expect(formatShortcut('e')).toBe('E 编辑')
      expect(formatShortcut('d')).toBe('D 详情')
      expect(formatShortcut('m')).toBe('M 维护')
      expect(formatShortcut('c')).toBe('C 克隆')
    })

    it('should format delete key with description', () => {
      expect(formatShortcut('delete')).toBe('Del 删除')
      expect(formatShortcut('Delete')).toBe('Del 删除')
      expect(formatShortcut('backspace')).toBe('Del 删除')
    })

    it('should uppercase unknown shortcuts', () => {
      expect(formatShortcut('x')).toBe('X')
      expect(formatShortcut('ctrl+s')).toBe('CTRL+S')
    })

    it('should handle empty values', () => {
      expect(formatShortcut('')).toBe('')
      expect(formatShortcut(null)).toBe('')
    })
  })

  describe('shortcut consistency', () => {
    it('SHORTCUT_LABELS should cover all SHORTCUT_KEYS', () => {
      Object.values(SHORTCUT_KEYS).forEach(key => {
        const normalized = key.toLowerCase()
        const hasLabel = SHORTCUT_LABELS[normalized] !== undefined
        expect(hasLabel, `Missing label for ${key}`).toBe(true)
      })
    })
  })
})
