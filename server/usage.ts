import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { RoleCosts, UsageResponse } from '../shared/types'
import { projectId } from './projects'
import { findProjectFolders } from './scan'
import { summarizeUsage, type UsageRow } from './usage-stats'

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

function hasUsageTable(db: Database.Database): boolean {
  const row = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'usage'")
    .get()
  return row !== undefined
}

function toUsageRow(r: Record<string, unknown>): UsageRow | null {
  const runId = num(r.run_id)
  const role = str(r.role)
  const inputTokens = num(r.input_tokens)
  const outputTokens = num(r.output_tokens)
  if (runId === null || role === null || inputTokens === null || outputTokens === null) return null
  return {
    runId,
    role,
    model: str(r.model),
    inputTokens,
    outputTokens,
    costUsd: num(r.cost_usd),
  }
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ')
}

/** Per-run role costs for the given runs; all null when the database has no usage table. */
export function readRoleCosts(
  db: Database.Database,
  runIds: readonly number[],
): Map<number, RoleCosts> {
  const out = new Map<number, RoleCosts>()
  if (runIds.length === 0 || !hasUsageTable(db)) return out
  const rows = db
    .prepare(
      `SELECT run_id, role, SUM(cost_usd) AS cost FROM usage
       WHERE run_id IN (${placeholders(runIds.length)}) GROUP BY run_id, role`,
    )
    .all(...runIds) as Record<string, unknown>[]
  for (const r of rows) {
    const runId = num(r.run_id)
    const role = str(r.role)
    const cost = num(r.cost)
    if (runId === null || role === null) continue
    if (role !== 'build' && role !== 'fix' && role !== 'holdout' && role !== 'review') continue
    const costs = out.get(runId) ?? { build: null, fix: null, holdout: null, review: null }
    costs[role] = cost
    out.set(runId, costs)
  }
  return out
}

/**
 * Usage by role and model over the last `window` finished runs; null when the id matches
 * no scanned project. Throws when the database cannot be read.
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
    const runs = db
      .prepare('SELECT id FROM runs WHERE outcome IS NOT NULL ORDER BY id DESC LIMIT ?')
      .all(window) as Record<string, unknown>[]
    const runIds = runs.map((r) => num(r.id)).filter((n): n is number => n !== null)
    const raw =
      runIds.length === 0 || !hasUsageTable(db)
        ? []
        : (db
            .prepare(
              `SELECT run_id, role, model, input_tokens, output_tokens, cost_usd FROM usage
               WHERE run_id IN (${placeholders(runIds.length)})`,
            )
            .all(...runIds) as Record<string, unknown>[])
    const rows = raw.map(toUsageRow).filter((r): r is UsageRow => r !== null)
    return {
      project: { id, name: basename(path) },
      window,
      roles: summarizeUsage(rows),
    }
  } finally {
    db.close()
  }
}
