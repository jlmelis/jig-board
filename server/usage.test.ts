import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type {
  ProjectsResponse,
  RunDetailResponse,
  RunsResponse,
  UsageResponse,
} from '../shared/types'
import { createApp } from './app'
import { summarizeUsage, type UsageRow } from './usage'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

const usageRow = (o: Partial<UsageRow> = {}): UsageRow => ({
  runId: 1,
  role: 'build',
  model: 'm1',
  inputTokens: 100,
  outputTokens: 10,
  costUsd: null,
  ...o,
})

it('summarizes usage by role and model in jig order', () => {
  const roles = summarizeUsage([
    usageRow({ runId: 1, role: 'build', model: 'm1', inputTokens: 100, costUsd: 1 }),
    usageRow({ runId: 1, role: 'build', model: 'm1', inputTokens: 300, costUsd: 0.5 }),
    usageRow({ runId: 1, role: 'fix', model: 'm1', costUsd: 1 }),
    usageRow({ runId: 1, role: 'holdout', model: 'm2', costUsd: 1 }),
    usageRow({ runId: 1, role: 'review', model: null, costUsd: 0.5 }),
    usageRow({ runId: 1, role: 'plan', model: 'm2', costUsd: 1 }),
    usageRow({ runId: 1, role: 'zeta', model: 'm3', costUsd: null }),
  ])
  expect(roles.map((r) => r.role)).toEqual(['build', 'fix', 'holdout', 'review', 'plan', 'zeta'])
  expect(roles[0]).toMatchObject({
    model: 'm1',
    calls: 2,
    runs: 1,
    medianInputTokens: 200,
    medianOutputTokens: 10,
    totalCost: 1.5,
    medianCostPerRun: 1.5,
    costShare: 0.3,
  })
  expect(roles[4]).toMatchObject({ totalCost: 1, costShare: 0.2 })
  expect(roles[5]).toMatchObject({ totalCost: null, costShare: null })
})

it('orders known costs before unknown and higher totals first', () => {
  const roles = summarizeUsage([
    usageRow({ role: 'build', model: 'low', costUsd: 1 }),
    usageRow({ role: 'build', model: 'none', costUsd: null }),
    usageRow({ role: 'build', model: 'high', costUsd: 3 }),
  ])
  expect(roles.map((r) => r.model)).toEqual(['high', 'low', 'none'])
})

it('orders roles and models by code point, not locale', () => {
  const roles = summarizeUsage([
    usageRow({ role: 'Zeta', model: 'm' }),
    usageRow({ role: 'alpha', model: 'm' }),
    usageRow({ role: 'build', model: 'haiku' }),
    usageRow({ role: 'build', model: 'Opus' }),
  ])
  expect(roles.map((r) => [r.role, r.model])).toEqual([
    ['build', 'Opus'],
    ['build', 'haiku'],
    ['Zeta', 'm'],
    ['alpha', 'm'],
  ])
})

function setup(): { root: string; dir: string; app: ReturnType<typeof createApp> } {
  const root = mkdtempSync(join(tmpdir(), 'board-usage-'))
  const dir = join(root, 'proj')
  mkdirSync(join(dir, '.jig'), { recursive: true })
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(schema)
  const run = db.prepare(
    `INSERT INTO runs (id, intent_title, intent_digest, intent_text, has_checks, profile,
       started_at, finished_at, outcome) VALUES (?, 't', 'd', 'x', 0, 'p', 1, 2, ?)`,
  )
  run.run(1, 'published')
  run.run(2, 'published')
  run.run(3, null)
  const use = db.prepare(
    `INSERT INTO usage (run_id, role, round, profile, model, input_tokens, output_tokens, cost_usd)
     VALUES (?, ?, 1, 'p', ?, ?, ?, ?)`,
  )
  for (const u of [
    [1, 'build', 'm1', 100, 10, 1],
    [1, 'fix', 'm1', 300, 30, 0.5],
    [1, 'review', 'm2', 50, 5, null],
    [2, 'build', 'm1', 200, 20, 2],
    [2, 'build', 'm0', 10, 1, null],
    [2, 'holdout', 'm2', 40, 4, 0.5],
    [2, 'plan', 'm2', 8, 2, null],
    [3, 'build', 'm1', 999, 99, 9],
  ]) {
    use.run(...u)
  }
  db.close()
  return { root, dir, app: createApp([root]) }
}

async function projectId(app: ReturnType<typeof createApp>): Promise<string> {
  const body = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  return body.projects[0]?.id ?? ''
}

it('serves usage by role for the window and includes role costs on runs', async () => {
  const { app } = setup()
  const id = await projectId(app)
  const res = await app.request(`/api/projects/${id}/usage`)
  expect(res.status).toBe(200)
  const body = (await res.json()) as UsageResponse
  expect(body.project).toEqual({ id, name: 'proj' })
  expect(body.window).toBe(30)
  expect(
    body.roles.map((r) => [
      r.role,
      r.model,
      r.calls,
      r.runs,
      r.medianInputTokens,
      r.medianOutputTokens,
      r.totalCost,
      r.medianCostPerRun,
      r.costShare,
    ]),
  ).toEqual([
    ['build', 'm1', 2, 2, 150, 15, 3, 1.5, 0.75],
    ['build', 'm0', 1, 1, 10, 1, null, null, null],
    ['fix', 'm1', 1, 1, 300, 30, 0.5, 0.5, 0.125],
    ['holdout', 'm2', 1, 1, 40, 4, 0.5, 0.5, 0.125],
    ['review', 'm2', 1, 1, 50, 5, null, null, null],
    ['plan', 'm2', 1, 1, 8, 2, null, null, null],
  ])
  const runs = (await (await app.request(`/api/projects/${id}/runs`)).json()) as RunsResponse
  expect(runs.runs.find((r) => r.id === 1)?.roleCosts).toEqual({
    build: 1,
    fix: 0.5,
    holdout: null,
    review: null,
  })
  expect(runs.runs.find((r) => r.id === 2)?.roleCosts).toEqual({
    build: 2,
    fix: null,
    holdout: 0.5,
    review: null,
  })
  const detail = (await (
    await app.request(`/api/projects/${id}/runs/1`)
  ).json()) as RunDetailResponse
  expect(detail.run.roleCosts).toEqual({ build: 1, fix: 0.5, holdout: null, review: null })
})

it('validates window and project, and handles older databases without usage', async () => {
  const { app, dir } = setup()
  const id = await projectId(app)
  for (const bad of ['0', '501', 'abc', '-1']) {
    expect((await app.request(`/api/projects/${id}/usage?window=${bad}`)).status).toBe(400)
  }
  expect((await app.request('/api/projects/nope/usage')).status).toBe(404)
  const limited = (await (
    await app.request(`/api/projects/${id}/usage?window=1`)
  ).json()) as UsageResponse
  expect(limited.roles.map((r) => [r.role, r.model])).toEqual([
    ['build', 'm1'],
    ['build', 'm0'],
    ['holdout', 'm2'],
    ['plan', 'm2'],
  ])

  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec('DROP TABLE usage')
  db.close()
  const old = await app.request(`/api/projects/${id}/usage`)
  expect(old.status).toBe(200)
  expect(((await old.json()) as UsageResponse).roles).toEqual([])
  const runs = (await (await app.request(`/api/projects/${id}/runs`)).json()) as RunsResponse
  expect(runs.runs[0]?.roleCosts).toEqual({ build: null, fix: null, holdout: null, review: null })
})

it('reports a database without a runs table as a JSON error', async () => {
  const root = mkdtempSync(join(tmpdir(), 'board-usage-old-'))
  mkdirSync(join(root, 'proj', '.jig'), { recursive: true })
  const db = new Database(join(root, 'proj', '.jig', 'jig.db'))
  db.exec('CREATE TABLE other (x)')
  db.close()
  const app = createApp([root])
  const id = await projectId(app)
  const res = await app.request(`/api/projects/${id}/usage`)
  expect(res.status).toBe(422)
  expect(await res.json()).toHaveProperty('error')
})

it('reports an unreadable database as a JSON error', async () => {
  const { app, dir } = setup()
  const id = await projectId(app)
  writeFileSync(join(dir, '.jig', 'jig.db'), 'not a database')
  const res = await app.request(`/api/projects/${id}/usage`)
  expect(res.status).toBe(422)
  expect(await res.json()).toHaveProperty('error')
})
