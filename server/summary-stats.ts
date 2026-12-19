import type { ProfileSummary } from '../shared/types'

/** The columns of a finished run that the per-profile numbers need. */
export type SummaryRow = {
  profile: string
  outcome: string
  rounds: number
  costUsd: number | null
  startedAt: number | null
  finishedAt: number | null
}

const GREEN = new Set(['published', 'committed', 'publish_error'])

/** Median; the mean of the two middle values when even; null for no values. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const hi = sorted[mid] ?? 0
  const lo = sorted[mid - 1] ?? hi
  return sorted.length % 2 === 1 ? hi : (lo + hi) / 2
}

function summarize(profile: string, rows: readonly SummaryRow[]): ProfileSummary {
  const runs = rows.length
  const green = rows.filter((r) => GREEN.has(r.outcome))
  const costs = rows.map((r) => r.costUsd).filter((c): c is number => c !== null)
  const minutes: number[] = []
  for (const r of rows) {
    if (r.finishedAt !== null && r.startedAt !== null)
      minutes.push((r.finishedAt - r.startedAt) / 60)
  }
  return {
    profile,
    runs,
    greenRate: green.length / runs,
    firstPassRate: green.filter((r) => r.rounds === 1).length / runs,
    medianRounds: median(rows.map((r) => r.rounds)),
    medianMinutes: median(minutes),
    costPerGreen:
      costs.length === 0 || green.length === 0
        ? null
        : costs.reduce((a, b) => a + b, 0) / green.length,
  }
}

/** One entry per builder profile, most runs first. */
export function summarizeByProfile(rows: readonly SummaryRow[]): ProfileSummary[] {
  const groups = new Map<string, SummaryRow[]>()
  for (const r of rows) {
    const g = groups.get(r.profile)
    if (g) g.push(r)
    else groups.set(r.profile, [r])
  }
  return [...groups]
    .map(([profile, g]) => summarize(profile, g))
    .sort((a, b) => b.runs - a.runs || a.profile.localeCompare(b.profile))
}
