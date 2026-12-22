import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { RoleCosts, Run, RunsResponse } from '../shared/types'
import { projectId } from './projects'
import { findProjectFolders } from './scan'
import { emptyRoleCosts, readRoleCosts } from './usage'

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 500

/** Parses the `limit` query param; null when present but invalid. */
export function parseLimit(raw: string | undefined): number | null {
  if (raw === undefined) return DEFAULT_LIMIT
  if (!/^\d+$/.test(raw)) return null
  const n = Number(raw)
  return n >= 1 && n <= MAX_LIMIT ? n : null
}

export const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
export const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null
const iso = (v: unknown): string | null => {
  const t = num(v)
  if (t === null) return null
  const d = new Date(t * 1000)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Validates one database row; null when it has no usable id. */
export function toRun(r: Record<string, unknown>, roleCosts: RoleCosts): Run | null {
  const id = num(r.id)
  if (id === null) return null
  return {
    id,
    title: str(r.intent_title) ?? '',
    outcome: str(r.outcome),
    rounds: num(r.rounds) ?? 0,
    profile: str(r.profile) ?? '',
    reviewerProfile: str(r.reviewer_profile),
    costUsd: num(r.cost_usd),
    roleCosts,
    startedAt: iso(r.started_at),
    finishedAt: iso(r.finished_at),
    prUrl: str(r.pr_url),
    prState: str(r.pr_state),
  }
}

/**
 * Newest-first runs of a project; null when the id matches no scanned project.
 * Throws when the database cannot be read.
 */
export function readRuns(roots: readonly string[], id: string, limit: number): RunsResponse | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const rows = db
      // SELECT *: jig databases of other versions have different columns; a missing one reads as null.
      .prepare('SELECT * FROM runs ORDER BY started_at DESC, id DESC LIMIT ?')
      .all(limit) as Record<string, unknown>[]
    const ids = rows.map((r) => num(r.id)).filter((n): n is number => n !== null)
    const roleCosts = readRoleCosts(db, ids)
    const runs = rows
      .map((r) => {
        const id = num(r.id)
        return id === null ? null : toRun(r, roleCosts.get(id) ?? emptyRoleCosts())
      })
      .filter((r): r is Run => r !== null)
    return { project: { id, name: basename(path) }, runs }
  } finally {
    db.close()
  }
}
