import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { RoleCosts, UsageResponse, UsageRole } from '../shared/types'
import { projectId } from './projects'
import { findProjectFolders } from './scan'
import { median } from './summary-stats'

/** One usage row of a run in the window. */
export type UsageRow = {
  runId: number
  role: string
  model: string | null
  inputTokens: number
  outputTokens: number
  costUsd: number | null
}

const ROLE_ORDER = ['build', 'fix', 'holdout', 'review'] as const

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

const roleRank = (role: string): number => {
  const i = (ROLE_ORDER as readonly string[]).indexOf(role)
  return i === -1 ? ROLE_ORDER.length : i
}

/** Code-point string order, like Python's plain string comparison. */
function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function compareRoles(a: UsageRole, b: UsageRole): number {
  const ra = roleRank(a.role)
  const rb = roleRank(b.role)
  if (ra !== rb) return ra - rb
  if (ra === ROLE_ORDER.length) {
    const byRole = compareStrings(a.role, b.role)
    if (byRole !== 0) return byRole
  }
  if (a.totalCost !== null && b.totalCost === null) return -1
  if (a.totalCost === null && b.totalCost !== null) return 1
  if (a.totalCost !== null && b.totalCost !== null && a.totalCost !== b.totalCost) {
    return b.totalCost - a.totalCost
  }
  return compareStrings(a.model ?? '', b.model ?? '')
}

/** One entry per (role, model) in jig's stats order, with shares of the window's known cost. */
export function summarizeUsage(rows: readonly UsageRow[]): UsageRole[] {
  let windowCost = 0
  for (const r of rows) {
    if (r.costUsd !== null) windowCost += r.costUsd
  }
  const groups = new Map<string, UsageRow[]>()
  for (const r of rows) {
    const key = JSON.stringify([r.role, r.model])
    const g = groups.get(key)
    if (g) g.push(r)
    else groups.set(key, [r])
  }
  const entries: UsageRole[] = []
  for (const g of groups.values()) {
    const first = g[0]
    if (!first) continue
    const perRun = new Map<number, number>()
    let totalCost: number | null = null
    for (const r of g) {
      if (r.costUsd === null) continue
      totalCost = (totalCost ?? 0) + r.costUsd
      perRun.set(r.runId, (perRun.get(r.runId) ?? 0) + r.costUsd)
    }
    entries.push({
      role: first.role,
      model: first.model,
      calls: g.length,
      runs: new Set(g.map((r) => r.runId)).size,
      medianInputTokens: median(g.map((r) => r.inputTokens)),
      medianOutputTokens: median(g.map((r) => r.outputTokens)),
      totalCost,
      medianCostPerRun: perRun.size === 0 ? null : median([...perRun.values()]),
      costShare: totalCost === null || windowCost === 0 ? null : totalCost / windowCost,
    })
  }
  return entries.sort(compareRoles)
}

export function emptyRoleCosts(): RoleCosts {
  return { build: null, fix: null, holdout: null, review: null }
}

function hasUsageTable(db: Database.Database): boolean {
  return (
    db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'usage'").get() !==
    undefined
  )
}

function toUsageRow(r: Record<string, unknown>): UsageRow | null {
  const runId = num(r.run_id)
  if (runId === null || typeof r.role !== 'string') return null
  return {
    runId,
    role: r.role,
    model: typeof r.model === 'string' ? r.model : null,
    inputTokens: num(r.input_tokens) ?? 0,
    outputTokens: num(r.output_tokens) ?? 0,
    costUsd: num(r.cost_usd),
  }
}

/**
 * Per-run-role costs for the given runs; every run gets an entry. Older databases
 * without a usage table get all nulls.
 */
export function readRoleCosts(
  db: Database.Database,
  runIds: readonly number[],
): Map<number, RoleCosts> {
  const out = new Map<number, RoleCosts>()
  for (const id of runIds) out.set(id, emptyRoleCosts())
  if (runIds.length === 0 || !hasUsageTable(db)) return out
  const raw = db
    .prepare(
      `SELECT run_id, role, SUM(cost_usd) AS cost FROM usage
       WHERE run_id IN (SELECT value FROM json_each(?)) GROUP BY run_id, role`,
    )
    .all(JSON.stringify(runIds)) as Record<string, unknown>[]
  for (const r of raw) {
    const runId = num(r.run_id)
    const role = typeof r.role === 'string' ? r.role : null
    if (runId === null || role === null) continue
    const costs = out.get(runId)
    if (!costs || !(ROLE_ORDER as readonly string[]).includes(role)) continue
    costs[role as keyof RoleCosts] = num(r.cost)
  }
  return out
}

/**
 * Usage by role over the last `window` finished runs; null when the id matches no
 * scanned project. Throws when the database cannot be read.
 */
export function readUsage(
  roots: readonly string[],
  id: string,
  window: number,
): UsageResponse | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const project = { id, name: basename(path) }
    if (!hasUsageTable(db)) {
      // Older databases have no usage table; still fail like /summary when runs is missing.
      db.prepare('SELECT id FROM runs LIMIT 0').all()
      return { project, window, roles: [] }
    }
    const raw = db
      .prepare(
        `SELECT run_id, role, model, input_tokens, output_tokens, cost_usd FROM usage
         WHERE run_id IN (
           SELECT id FROM runs WHERE outcome IS NOT NULL ORDER BY id DESC LIMIT ?
         )`,
      )
      .all(window) as Record<string, unknown>[]
    const rows = raw.map(toUsageRow).filter((r): r is UsageRow => r !== null)
    return { project, window, roles: summarizeUsage(rows) }
  } finally {
    db.close()
  }
}
