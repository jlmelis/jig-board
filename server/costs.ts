import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { CostPoint, CostsResponse } from '../shared/types'
import { projectId } from './projects'
import { findProjectFolders } from './scan'

/** Fetch a day more than the chart shows so any timezone can bucket its 30 local days. */
const LOOKBACK_DAYS = 31

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/**
 * Costed runs that started in the recent past; null when the id matches no scanned
 * project. Throws when the database cannot be read.
 */
export function readCosts(
  roots: readonly string[],
  id: string,
  now: number = Date.now(),
): CostsResponse | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const since = Math.floor(now / 1000) - LOOKBACK_DAYS * 86_400
    const raw = db
      .prepare(
        `SELECT started_at, cost_usd FROM runs
         WHERE cost_usd IS NOT NULL AND started_at >= ? ORDER BY started_at`,
      )
      .all(since) as Record<string, unknown>[]
    const runs: CostPoint[] = []
    for (const r of raw) {
      const t = num(r.started_at)
      const cost = num(r.cost_usd)
      if (t !== null && cost !== null) {
        runs.push({ startedAt: new Date(t * 1000).toISOString(), costUsd: cost })
      }
    }
    return { project: { id, name: basename(path) }, runs }
  } finally {
    db.close()
  }
}
