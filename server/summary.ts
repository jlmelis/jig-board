import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { SummaryResponse } from '../shared/types'
import { projectId } from './projects'
import { findProjectFolders } from './scan'
import { summarizeByProfile, type SummaryRow } from './summary-stats'

const DEFAULT_WINDOW = 30
const MAX_WINDOW = 500

/** Parses the `window` query param; null when present but invalid. */
export function parseWindow(raw: string | undefined): number | null {
  if (raw === undefined) return DEFAULT_WINDOW
  if (!/^\d+$/.test(raw)) return null
  const n = Number(raw)
  return n >= 1 && n <= MAX_WINDOW ? n : null
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

function toRow(r: Record<string, unknown>): SummaryRow | null {
  if (typeof r.profile !== 'string' || typeof r.outcome !== 'string') return null
  return {
    profile: r.profile,
    outcome: r.outcome,
    rounds: num(r.rounds) ?? 0,
    costUsd: num(r.cost_usd),
    startedAt: num(r.started_at),
    finishedAt: num(r.finished_at),
  }
}

/**
 * Per-profile summary of the last `window` finished runs; null when the id matches no
 * scanned project. Throws when the database cannot be read.
 */
export function readSummary(
  roots: readonly string[],
  id: string,
  window: number,
): SummaryResponse | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const raw = db
      .prepare(
        `SELECT profile, outcome, rounds, cost_usd, started_at, finished_at
         FROM runs WHERE outcome IS NOT NULL ORDER BY id DESC LIMIT ?`,
      )
      .all(window) as Record<string, unknown>[]
    const rows = raw.map(toRow).filter((r): r is SummaryRow => r !== null)
    return {
      project: { id, name: basename(path) },
      window,
      profiles: summarizeByProfile(rows),
    }
  } finally {
    db.close()
  }
}
