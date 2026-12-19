import { expect, it } from 'vitest'
import { costByDay } from './cost-by-day'

const now = new Date(2026, 5, 15, 12)

it('sums by local date, zero-fills 30 days, oldest first', () => {
  const days = costByDay(
    [
      { startedAt: new Date(2026, 5, 15, 1).toISOString(), costUsd: 1 },
      { startedAt: new Date(2026, 5, 15, 23).toISOString(), costUsd: 0.5 },
      { startedAt: new Date(2026, 5, 10, 9).toISOString(), costUsd: 2 },
      { startedAt: new Date(2026, 4, 1, 9).toISOString(), costUsd: 9 },
    ],
    now,
  )
  expect(days).toHaveLength(30)
  expect(days[29]).toMatchObject({ date: '2026-06-15', usd: 1.5 })
  expect(days[24]).toMatchObject({ date: '2026-06-10', usd: 2 })
  expect(days[0]?.date).toBe('2026-05-17')
  expect(days.reduce((s, d) => s + d.usd, 0)).toBe(3.5)
})

it('is empty when nothing in the period has a cost', () => {
  expect(costByDay([], now)).toEqual([])
  expect(costByDay([{ startedAt: new Date(2026, 4, 1).toISOString(), costUsd: 3 }], now)).toEqual(
    [],
  )
})
