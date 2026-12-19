import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { CostsResponse, ProjectsResponse } from '../shared/types'
import { createApp } from './app'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

it('returns only recent runs that have a cost', async () => {
  const root = mkdtempSync(join(tmpdir(), 'board-costs-'))
  const dir = join(root, 'proj')
  mkdirSync(join(dir, '.jig'), { recursive: true })
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(schema)
  const ins = db.prepare(
    `INSERT INTO runs (id, profile, intent_title, intent_digest, intent_text, has_checks,
       cost_usd, started_at) VALUES (?, 'p', 't', 'd', 'x', 0, ?, ?)`,
  )
  const now = Math.floor(Date.now() / 1000)
  ins.run(1, 2.5, now - 3600)
  ins.run(2, null, now - 3600)
  ins.run(3, 9, now - 90 * 86_400)
  db.close()
  const app = createApp([root])
  const list = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  const res = await app.request(`/api/projects/${list.projects[0]?.id}/costs`)
  const body = (await res.json()) as CostsResponse
  expect(body.runs.map((r) => r.costUsd)).toEqual([2.5])
  expect((await app.request('/api/projects/nope/costs')).status).toBe(404)
})
