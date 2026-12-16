import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ProjectsResponse } from '../shared/types'
import { createApp } from './app'
import { expandHome } from './roots'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

function makeProject(dir: string, startedAt: number[]): void {
  mkdirSync(join(dir, '.jig'), { recursive: true })
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(schema)
  for (const t of startedAt) {
    db.prepare(
      `INSERT INTO runs (intent_title, intent_digest, intent_text, has_checks, profile, started_at)
       VALUES ('t', 'd', 'x', 0, 'p', ?)`,
    ).run(t)
  }
  db.close()
}

async function get(roots: string[]): Promise<ProjectsResponse> {
  const res = await createApp(roots).request('/api/projects')
  expect(res.status).toBe(200)
  return (await res.json()) as ProjectsResponse
}

it('discovers, counts and sorts projects, skipping ignored folders', async () => {
  const root = mkdtempSync(join(tmpdir(), 'board-'))
  makeProject(join(root, 'old'), [100])
  makeProject(join(root, 'group', 'new'), [100, 200])
  makeProject(join(root, 'empty'), [])
  makeProject(join(root, 'a', 'b', 'toodeep'), [1])
  makeProject(join(root, 'node_modules', 'x'), [1])
  makeProject(join(root, '.hidden', 'x'), [1])
  mkdirSync(join(root, 'other'))
  symlinkSync(join(root, 'old'), join(root, 'link'))
  mkdirSync(join(root, 'broken', '.jig'), { recursive: true })
  writeFileSync(join(root, 'broken', '.jig', 'jig.db'), 'not a database')

  const body = await get([root, join(root, 'missing')])
  expect(body.roots).toEqual([root, join(root, 'missing')])
  expect(body.projects.map((p) => p.name)).toEqual(['new', 'old', 'broken', 'empty'])
  const [n, o, broken, empty] = body.projects
  expect(n).toMatchObject({
    runs: 2,
    lastRunAt: new Date(200000).toISOString(),
    path: join(root, 'group', 'new'),
  })
  expect(o?.runs).toBe(1)
  expect(broken).toMatchObject({ runs: 0, lastRunAt: null })
  expect(broken?.error).toBeTruthy()
  expect(empty).toMatchObject({ runs: 0, lastRunAt: null })
  expect(empty?.error).toBeUndefined()
  expect(n?.id).toMatch(/^[A-Za-z0-9_-]+$/)
})

it('treats a root that is itself a project as one', async () => {
  const root = mkdtempSync(join(tmpdir(), 'board-'))
  makeProject(root, [5])
  expect((await get([root])).projects).toHaveLength(1)
})

it('expands a leading ~', () => {
  expect(expandHome('~/code', '/home/u')).toBe('/home/u/code')
  expect(expandHome('~', '/home/u')).toBe('/home/u')
  expect(expandHome('/x/~', '/home/u')).toBe('/x/~')
})
