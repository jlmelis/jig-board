import type { RoleUsage } from '../shared/types'
import { median } from './summary-stats'

/** The columns of a usage row that the by-role numbers need. */
export type UsageRow = {
  runId: number
  role: string
  model: string | null
  inputTokens: number
  outputTokens: number
  costUsd: number | null
}

const ROLE_ORDER = ['build', 'fix', 'holdout', 'review']

function roleRank(role: string): number {
  const i = ROLE_ORDER.indexOf(role)
  return i === -1 ? ROLE_ORDER.length : i
}

function compareUsage(a: RoleUsage, b: RoleUsage): number {
  const rankDiff = roleRank(a.role) - roleRank(b.role)
  if (rankDiff !== 0) return rankDiff
  if (roleRank(a.role) === ROLE_ORDER.length) {
    const roleDiff = a.role.localeCompare(b.role)
    if (roleDiff !== 0) return roleDiff
  }
  const aKnown = a.totalCost !== null
  const bKnown = b.totalCost !== null
  if (aKnown !== bKnown) return aKnown ? -1 : 1
  if (a.totalCost !== null && b.totalCost !== null && a.totalCost !== b.totalCost) {
    return b.totalCost - a.totalCost
  }
  return (a.model ?? '').localeCompare(b.model ?? '')
}

function summarizeGroup(
  role: string,
  model: string | null,
  rows: UsageRow[],
  known: number,
): RoleUsage {
  const costs = rows.map((r) => r.costUsd).filter((c): c is number => c !== null)
  const totalCost = costs.length === 0 ? null : costs.reduce((a, b) => a + b, 0)
  const perRun = new Map<number, number>()
  for (const r of rows) {
    if (r.costUsd === null) continue
    perRun.set(r.runId, (perRun.get(r.runId) ?? 0) + r.costUsd)
  }
  return {
    role,
    model,
    calls: rows.length,
    runs: new Set(rows.map((r) => r.runId)).size,
    medianInputTokens: median(rows.map((r) => r.inputTokens)) ?? 0,
    medianOutputTokens: median(rows.map((r) => r.outputTokens)) ?? 0,
    totalCost,
    medianCostPerRun: median([...perRun.values()]),
    costShare: totalCost !== null && known !== 0 ? totalCost / known : null,
  }
}

/** Usage grouped by role and model, ordered as jig stats does. */
export function summarizeUsage(rows: readonly UsageRow[]): RoleUsage[] {
  const known = rows.reduce((sum, r) => sum + (r.costUsd ?? 0), 0)
  const groups = new Map<string, Map<string | null, UsageRow[]>>()
  for (const r of rows) {
    let byModel = groups.get(r.role)
    if (!byModel) {
      byModel = new Map()
      groups.set(r.role, byModel)
    }
    const existing = byModel.get(r.model)
    if (existing) existing.push(r)
    else byModel.set(r.model, [r])
  }
  const out: RoleUsage[] = []
  for (const [role, byModel] of groups) {
    for (const [model, group] of byModel) {
      out.push(summarizeGroup(role, model, group, known))
    }
  }
  return out.sort(compareUsage)
}
