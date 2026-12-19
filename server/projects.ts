import Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import type { Project } from '../shared/types'
import { describeDbError } from './db-errors'
import { findProjectFolders } from './scan'

export function projectId(path: string): string {
  return Buffer.from(path).toString('base64url')
}

function readProject(path: string): Project {
  const base = { id: projectId(path), name: basename(path), path }
  let db: Database.Database | undefined
  try {
    db = new Database(join(path, '.jig', 'jig.db'), { readonly: true, fileMustExist: true })
    const row = db.prepare('SELECT COUNT(*) AS runs, MAX(started_at) AS last FROM runs').get() as {
      runs: number
      last: number | null
    }
    const lastRunAt = row.last === null ? null : new Date(row.last * 1000).toISOString()
    return { ...base, runs: row.runs, lastRunAt }
  } catch (e) {
    const error = describeDbError(e).message
    return { ...base, runs: 0, lastRunAt: null, error }
  } finally {
    db?.close()
  }
}

function compareProjects(a: Project, b: Project): number {
  if (a.lastRunAt && b.lastRunAt) {
    if (a.lastRunAt !== b.lastRunAt) return a.lastRunAt < b.lastRunAt ? 1 : -1
  } else if (a.lastRunAt || b.lastRunAt) {
    return a.lastRunAt ? -1 : 1
  }
  return a.name.localeCompare(b.name) || a.path.localeCompare(b.path)
}

export function listProjects(roots: readonly string[]): Project[] {
  return findProjectFolders(roots).map(readProject).sort(compareProjects)
}
