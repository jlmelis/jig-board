import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { SignalsResponse } from '../shared/types'
import { projectId } from './projects'
import { findProjectFolders } from './scan'
import { computeSignals, type SignalRow } from './signal-rules'

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

function toRow(r: Record<string, unknown>): SignalRow | null {
  if (typeof r.outcome !== 'string') return null
  return {
    outcome: r.outcome,
    hasChecks: num(r.has_checks) === 1,
    vacuousChecks: num(r.vacuous_checks) ?? 0,
    testEdits: num(r.test_edits) ?? 0,
    testerProfile: typeof r.tester_profile === 'string' ? r.tester_profile : null,
    holdoutTests: num(r.holdout_tests),
    holdoutErrors: num(r.holdout_errors),
    holdoutRetried: num(r.holdout_retried) === 1,
    reviewHit: num(r.review_hit),
    prState: typeof r.pr_state === 'string' ? r.pr_state : null,
    handEditLines: num(r.hand_edit_lines),
  }
}

/**
 * Signals over the last `window` finished runs; null when the id matches no scanned
 * project. Throws when the database cannot be read.
 */
export function readSignals(
  roots: readonly string[],
  id: string,
  window: number,
): SignalsResponse | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const raw = db
      .prepare(
        `SELECT id, outcome, has_checks, vacuous_checks, test_edits, tester_profile,
           holdout_tests, holdout_errors, holdout_retried, review_hit, pr_state, hand_edit_lines
         FROM runs WHERE outcome IS NOT NULL ORDER BY id DESC LIMIT ?`,
      )
      .all(window) as Record<string, unknown>[]
    const ids = raw.map((r) => num(r.id)).filter((n): n is number => n !== null)
    const gates = db
      .prepare(
        `SELECT run_id, name FROM gate_results
         WHERE round = 1 AND passed = 0 AND run_id IN (SELECT value FROM json_each(?))
         ORDER BY run_id, rowid`,
      )
      .all(JSON.stringify(ids)) as { run_id: number; name: string }[]
    const firstFailures: string[] = []
    let last: number | null = null
    for (const g of gates) {
      if (g.run_id === last) continue
      last = g.run_id
      firstFailures.push(g.name)
    }
    const rows = raw.map(toRow).filter((r): r is SignalRow => r !== null)
    return {
      project: { id, name: basename(path) },
      window,
      signals: computeSignals(rows, firstFailures),
    }
  } finally {
    db.close()
  }
}
