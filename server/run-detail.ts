import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { Finding, Holdout, RoundDetail, RunDetailResponse, Withdrawal } from '../shared/types'
import { projectId } from './projects'
import { num, str, toRun } from './runs'
import { findProjectFolders } from './scan'
import { readRoleCosts } from './usage'

type Row = Record<string, unknown>

function toHoldout(r: Row): Holdout | null {
  const tests = num(r.holdout_tests)
  if (tests === null) return null
  return {
    tests,
    failures: num(r.holdout_failures) ?? 0,
    errors: num(r.holdout_errors) ?? 0,
    retried: num(r.holdout_retried) === 1,
  }
}

function toRounds(rounds: Row[], gates: Row[]): RoundDetail[] {
  const out: RoundDetail[] = []
  for (const r of rounds) {
    const round = num(r.round)
    if (round === null) continue
    out.push({
      round,
      agentSec: num(r.agent_sec) ?? 0,
      agentRc: num(r.agent_rc) ?? 0,
      timedOut: num(r.agent_timed_out) === 1,
      gates: gates
        .filter((g) => num(g.round) === round)
        .map((g) => ({
          name: str(g.name) ?? '',
          kind: str(g.kind) ?? '',
          passed: num(g.passed) === 1,
          durationSec: num(g.duration_sec) ?? 0,
        })),
    })
  }
  return out
}

/** A findings table without `kind` or `pass` (older jig) holds only pass-1 findings. */
function toFindings(rows: Row[]): Finding[] {
  return rows
    .filter((f) => (str(f.kind) ?? 'finding') === 'finding')
    .map((f) => ({
      file: str(f.file) ?? '',
      line: num(f.line),
      severity: str(f.severity) ?? '',
      note: str(f.note) ?? '',
      pass: num(f.pass) ?? 1,
    }))
}

function toWithdrawals(rows: Row[]): Withdrawal[] {
  return rows
    .filter((f) => str(f.kind) === 'withdrawal')
    .map((f) => ({ file: str(f.file) ?? '', note: str(f.note) ?? '' }))
}

/**
 * One run with its rounds, holdout result, findings and intent; null when the project
 * or run is unknown. Throws when the database cannot be read.
 */
export function readRunDetail(
  roots: readonly string[],
  id: string,
  runId: number,
): RunDetailResponse | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const row = db.prepare('SELECT * FROM runs WHERE id = ?').get(runId) as Row | undefined
    const baseRun = row === undefined ? null : toRun(row)
    if (row === undefined || baseRun === null) return null
    const roleCosts = readRoleCosts(db, [baseRun.id])
    const run = { ...baseRun, roleCosts: roleCosts.get(baseRun.id) ?? baseRun.roleCosts }
    const rounds = db
      .prepare('SELECT * FROM rounds WHERE run_id = ? ORDER BY round')
      .all(runId) as Row[]
    const gates = db
      .prepare('SELECT * FROM gate_results WHERE run_id = ? ORDER BY round, rowid')
      .all(runId) as Row[]
    const findings = db
      .prepare('SELECT * FROM findings WHERE run_id = ? ORDER BY rowid')
      .all(runId) as Row[]
    return {
      project: { id, name: basename(path) },
      run,
      rounds: toRounds(rounds, gates),
      holdout: toHoldout(row),
      findings: toFindings(findings),
      withdrawals: toWithdrawals(findings),
      intent: str(row.intent_text) ?? '',
    }
  } finally {
    db.close()
  }
}
