import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ProjectsResponse, SummaryResponse } from '../shared/types'
import { createApp } from './app'
import { median, summarizeByProfile } from './summary-stats'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

type R = [string, number, string | null, number, number | null, number | null, number | null]
// [profile, id, outcome, rounds, cost, started, finished]

async function setup(rows: R[]) {
  const root = mkdtempSync(join(tmpdir(), 'board-summary-'))
  const dir = join(root, 'proj')
  mkdirSync(join(dir, '.jig'), { recursive: true })
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(schema)
  const ins = db.prepare(
    `INSERT INTO runs (id, profile, intent_title, intent_digest, intent_text, has_checks,
       outcome, rounds, cost_usd, started_at, finished_at) VALUES (?, ?, 't', 'd', 'x', 0, ?, ?, ?, ?, ?)`,
  )
  for (const [profile, id, outcome, rounds, cost, start, fin] of rows) {
    ins.run(id, profile, outcome, rounds, cost, start ?? 0, fin)
  }
  db.close()
  const app = createApp([root])
  const list = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  return { app, id: list.projects[0]?.id ?? '' }
}

it('computes the median with even and empty inputs', () => {
  expect(median([])).toBeNull()
  expect(median([3, 1, 2])).toBe(2)
  expect(median([4, 1, 2, 3])).toBe(2.5)
})

it('summarizes per profile as defined in jig-signals', () => {
  const [a] = summarizeByProfile([
    { profile: 'a', outcome: 'published', rounds: 1, costUsd: 1, startedAt: 0, finishedAt: 60 },
    {
      profile: 'a',
      outcome: 'publish_error',
      rounds: 3,
      costUsd: 2,
      startedAt: 0,
      finishedAt: 180,
    },
    { profile: 'a', outcome: 'gate_cap', rounds: 5, costUsd: null, startedAt: 0, finishedAt: null },
    { profile: 'a', outcome: 'committed', rounds: 1, costUsd: null, startedAt: 0, finishedAt: 120 },
  ])
  expect(a).toEqual({
    profile: 'a',
    runs: 4,
    greenRate: 0.75,
    firstPassRate: 0.5,
    medianRounds: 2,
    medianMinutes: 2,
    costPerGreen: 1,
  })
})

it('gives null where the definition gives none', () => {
  const [a] = summarizeByProfile([
    { profile: 'a', outcome: 'timeout', rounds: 2, costUsd: null, startedAt: 0, finishedAt: null },
    {
      profile: 'a',
      outcome: 'published',
      rounds: 1,
      costUsd: null,
      startedAt: 0,
      finishedAt: null,
    },
  ])
  expect(a).toMatchObject({ medianMinutes: null, costPerGreen: null, greenRate: 0.5 })
})

it('serves the window of finished runs, grouped by profile', async () => {
  const { app, id } = await setup([
    ['old', 1, 'published', 1, 1, 0, 60],
    ['x', 2, 'published', 1, 2, 0, 60],
    ['x', 3, 'timeout', 4, 1, 0, 120],
    ['y', 4, null, 0, null, 0, null],
    ['y', 5, 'committed', 2, 3, 0, 300],
  ])
  const res = await app.request(`/api/projects/${id}/summary?window=3`)
  expect(res.status).toBe(200)
  const body = (await res.json()) as SummaryResponse
  expect(body.window).toBe(3)
  expect(body.profiles.map((p) => [p.profile, p.runs])).toEqual([
    ['x', 2],
    ['y', 1],
  ])
  expect(body.profiles[1]).toMatchObject({ greenRate: 1, firstPassRate: 0, costPerGreen: 3 })
  const all = (await (await app.request(`/api/projects/${id}/summary`)).json()) as SummaryResponse
  expect(all.window).toBe(30)
  expect(all.profiles.map((p) => p.profile)).toEqual(['x', 'old', 'y'])
})

it('validates window and project', async () => {
  const { app, id } = await setup([])
  for (const bad of ['0', '501', 'abc', '-1']) {
    expect((await app.request(`/api/projects/${id}/summary?window=${bad}`)).status).toBe(400)
  }
  const empty = (await (await app.request(`/api/projects/${id}/summary`)).json()) as SummaryResponse
  expect(empty.profiles).toEqual([])
  expect((await app.request('/api/projects/nope/summary')).status).toBe(404)
})
