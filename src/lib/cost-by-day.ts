import type { CostPoint } from '../../shared/types'

export type DayCost = { date: string; label: string; usd: number }

const pad = (n: number) => String(n).padStart(2, '0')
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/**
 * Cost summed per local calendar day for the `days` days ending on `now`'s day, oldest
 * first, with 0 for days without runs. Empty when no run in the period has a cost.
 */
export function costByDay(
  runs: readonly CostPoint[],
  now: Date = new Date(),
  days = 30,
): DayCost[] {
  const totals = new Map<string, number>()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  let any = false
  for (const r of runs) {
    const d = new Date(r.startedAt)
    if (Number.isNaN(d.getTime())) continue
    if (d >= start && d < end) any = true
    totals.set(key(d), (totals.get(key(d)) ?? 0) + r.costUsd)
  }
  const out: DayCost[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    out.push({
      date: key(d),
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      usd: totals.get(key(d)) ?? 0,
    })
  }
  return any ? out : []
}

/** Rounds a value up to 1, 2 or 5 times a power of ten (at least $0.01) for the top axis tick. */
export function niceMax(max: number): number {
  const v = Math.max(max, 0.01)
  const pow = 10 ** Math.floor(Math.log10(v))
  const step = [1, 2, 5, 10].find((m) => m * pow >= v - 1e-12) ?? 10
  return Math.round(step * pow * 1e6) / 1e6
}
