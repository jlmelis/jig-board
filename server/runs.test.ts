import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ProjectsResponse, RunsResponse } from '../shared/types'
import { createApp } from './app'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

function setup(): { app: ReturnType<typeof createApp>; id: string } {
  const root = mkdtempSync(join(tmpdir(), 'board-runs-'))
  const dir = join(root, 'proj')
  mkdirSync(join(dir, '.jig'), { recursive: true })
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(schema)
  const ins = db.prepare(
    `INSERT INTO runs (intent_title, intent_digest, intent_text, has_checks, profile, started_at,
       finished_at, outcome, rounds, cost_usd, reviewer_profile, pr_url, pr_state)
     VALUES (?, 'd', 'x', 0, 'b', ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  ins.run('first', 100, 160, 'merged', 2, 1.5, 'rev', 'http://pr/1', 'merged')
  ins.run('second', 200, null, null, 0, null, null, null, null)
  ins.run('third', 300, 310, 'cost_cap', 1, 0.25, null, null, null)
  db.close()
  return { app: createApp([root]), id: '' }
}

async function projectId(app: ReturnType<typeof createApp>): Promise<string> {
  const body = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  return body.projects[0]?.id ?? ''
}

it('lists runs newest first with null for unknowns', async () => {
  const { app } = setup()
  const id = await projectId(app)
  const res = await app.request(`/api/projects/${id}/runs`)
  expect(res.status).toBe(200)
  const { runs } = (await res.json()) as RunsResponse
  expect(runs.map((r) => r.title)).toEqual(['third', 'second', 'first'])
  expect(runs[1]).toEqual({
    id: 2,
    title: 'second',
    outcome: null,
    rounds: 0,
    profile: 'b',
    reviewerProfile: null,
    testerProfile: null,
    costUsd: null,
    startedAt: new Date(200000).toISOString(),
    finishedAt: null,
    prUrl: null,
    prState: null,
  })
  expect(runs[2]).toMatchObject({
    reviewerProfile: 'rev',
    costUsd: 1.5,
    finishedAt: new Date(160000).toISOString(),
    prUrl: 'http://pr/1',
    prState: 'merged',
  })
})

it('applies and validates limit', async () => {
  const { app } = setup()
  const id = await projectId(app)
  const one = (await (await app.request(`/api/projects/${id}/runs?limit=1`)).json()) as RunsResponse
  expect(one.runs).toHaveLength(1)
  for (const bad of ['0', '501', 'abc', '-1']) {
    const res = await app.request(`/api/projects/${id}/runs?limit=${bad}`)
    expect(res.status).toBe(400)
    expect(await res.json()).toHaveProperty('error')
  }
})

it('returns 404 for an unknown project', async () => {
  const { app } = setup()
  const res = await app.request('/api/projects/nope/runs')
  expect(res.status).toBe(404)
  expect(await res.json()).toHaveProperty('error')
})
