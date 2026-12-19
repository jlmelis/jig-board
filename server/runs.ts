import Database from 'better-sqlite3'
import { join } from 'node:path'
import type { Run } from '../shared/types'
import { projectId } from './projects'
import { findProjectFolders } from './scan'

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 500

/** Parses the `limit` query param; null when present but invalid. */
export function parseLimit(raw: string | undefined): number | null {
  if (raw === undefined) return DEFAULT_LIMIT
  if (!/^\d+$/.test(raw)) return null
  const n = Number(raw)
  return n >= 1 && n <= MAX_LIMIT ? n : null
}

type Row = {
  id: number
  intent_title: string
  outcome: string | null
  rounds: number
  profile: string
  reviewer_profile: string | null
  tester_profile: string | null
  cost_usd: number | null
  started_at: number
  finished_at: number | null
  pr_url: string | null
  pr_state: string | null
}

const iso = (t: number | null): string | null =>
  t === null ? null : new Date(t * 1000).toISOString()

function toRun(r: Row): Run {
  return {
    id: r.id,
    title: r.intent_title,
    outcome: r.outcome,
    rounds: r.rounds,
    profile: r.profile,
    reviewerProfile: r.reviewer_profile,
    testerProfile: r.tester_profile,
    costUsd: r.cost_usd,
    startedAt: new Date(r.started_at * 1000).toISOString(),
    finishedAt: iso(r.finished_at),
    prUrl: r.pr_url,
    prState: r.pr_state,
  }
}

/** Newest-first runs of a project; null when the id matches no scanned project. */
export function readRuns(roots: readonly string[], id: string, limit: number): Run[] | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const rows = db
      .prepare(
        `SELECT id, intent_title, outcome, rounds, profile, reviewer_profile, tester_profile,
                cost_usd, started_at, finished_at, pr_url, pr_state
         FROM runs ORDER BY started_at DESC, id DESC LIMIT ?`,
      )
      .all(limit) as Row[]
    return rows.map(toRun)
  } finally {
    db.close()
  }
}
