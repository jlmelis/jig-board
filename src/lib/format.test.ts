import { expect, it } from 'vitest'
import { formatExact, formatNumber, formatPercent, formatRelative, formatShare } from './format'

const now = Date.parse('2026-06-01T12:00:00Z')

it('formats relative times', () => {
  expect(formatRelative('2026-06-01T09:00:00Z', now)).toBe('3 hours ago')
  expect(formatRelative('2026-05-30T12:00:00Z', now)).toBe('2 days ago')
  expect(formatRelative('2026-06-01T11:59:50Z', now)).toBe('just now')
})

it('uses a dash for unknown times', () => {
  expect(formatRelative(null, now)).toBe('—')
  expect(formatRelative('garbage', now)).toBe('—')
  expect(formatExact(null)).toBe('')
  expect(formatExact('garbage')).toBe('')
  expect(formatExact('2026-06-01T09:00:00Z')).not.toBe('')
})

it('formats percents and numbers', () => {
  expect(formatPercent(0.756)).toBe('76%')
  expect(formatPercent(null)).toBe('—')
  expect(formatNumber(2.25)).toBe('2.3')
  expect(formatNumber(null)).toBe('—')
  expect(formatShare(0.123)).toBe('12.3%')
  expect(formatShare(0.75)).toBe('75.0%')
  expect(formatShare(null)).toBe('—')
})
