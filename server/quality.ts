import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { QualityResponse } from '../shared/types'
import { projectId } from './projects'
import { computeQuality, type QualityRow } from './quality-rules'
import { findProjectFolders } from './scan'

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

function toRow(r: Record<string, unknown>): QualityRow {
  return {
    prState: str(r.pr_state),
    reviewerProfile: str(r.reviewer_profile),
    handEditLines: num(r.hand_edit_lines),
    reviewHit: num(r.review_hit),
    reviewFixResolved: num(r.review_fix_resolved),
  }
}

/**
 * Quality rates over the last `window` finished runs; null when the id matches no
 * scanned project. Throws when the database cannot be read.
 */
export function readQuality(
  roots: readonly string[],
  id: string,
  window: number,
): QualityResponse | null {
  const path = findProjectFolders(roots).find((p) => projectId(p) === id)
  if (path === undefined) return null
  const db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
  try {
    const raw = db
      // SELECT *: columns that this jig version lacks read as null.
      .prepare('SELECT * FROM runs WHERE outcome IS NOT NULL ORDER BY id DESC LIMIT ?')
      .all(window) as Record<string, unknown>[]
    return {
      project: { id, name: basename(path) },
      window,
      ...computeQuality(raw.map(toRow)),
    }
  } finally {
    db.close()
  }
}
