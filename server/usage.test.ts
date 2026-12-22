import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ProjectsResponse, RunsResponse, UsageResponse } from '../shared/types'
import { createApp } from './app'
import { summarizeUsage, type UsageRow } from './usage-stats'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

function setup(rows: UsageRow[] = []) {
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
  for (const r of rows) {
    use.run(r.runId, r.role, r.model, r.inputTokens, r.outputTokens, r.costUsd)
  }
  db.close()
  const app = createApp([root])
  return { app, root, dir }
}

async function projectId(app: ReturnType<typeof createApp>): Promise<string> {
  const body = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  return body.projects[0]?.id ?? ''
}

it('groups usage by role and model in jig stats order', () => {
  const roles = summarizeUsage([
    { runId: 1, role: 'build', model: 'm1', inputTokens: 100, outputTokens: 10, costUsd: 1 },
    { runId: 1, role: 'fix', model: 'm1', inputTokens: 300, outputTokens: 30, costUsd: 0.5 },
    { runId: 1, role: 'review', model: 'm2', inputTokens: 50, outputTokens: 5, costUsd: null },
    { runId: 2, role: 'build', model: 'm1', inputTokens: 200, outputTokens: 20, costUsd: 2 },
    { runId: 2, role: 'build', model: 'm0', inputTokens: 10, outputTokens: 1, costUsd: null },
    { runId: 2, role: 'holdout', model: 'm2', inputTokens: 40, outputTokens: 4, costUsd: 0.5 },
    { runId: 2, role: 'plan', model: 'm2', inputTokens: 8, outputTokens: 2, costUsd: null },
  ])
  expect(
    roles.map((r) => [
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
})

it('returns cost share null when all costs are zero', () => {
  const [row] = summarizeUsage([
    { runId: 1, role: 'build', model: 'm', inputTokens: 1, outputTokens: 1, costUsd: 0 },
  ])
  expect(row).toMatchObject({ totalCost: 0, medianCostPerRun: 0, costShare: null })
})

it('serves usage for the runs in the window', async () => {
  const { app } = setup([
    { runId: 1, role: 'build', model: 'm1', inputTokens: 100, outputTokens: 10, costUsd: 1 },
    { runId: 1, role: 'review', model: 'm2', inputTokens: 50, outputTokens: 5, costUsd: null },
    { runId: 2, role: 'build', model: 'm1', inputTokens: 200, outputTokens: 20, costUsd: 2 },
    { runId: 3, role: 'build', model: 'm1', inputTokens: 999, outputTokens: 99, costUsd: 9 },
  ])
  const id = await projectId(app)
  const res = await app.request(`/api/projects/${id}/usage`)
  expect(res.status).toBe(200)
  const body = (await res.json()) as UsageResponse
  expect(body.window).toBe(30)
  expect(body.roles).toHaveLength(2)
  expect(body.roles[0]).toMatchObject({ role: 'build', calls: 2, totalCost: 3, costShare: 1 })
  expect(body.roles.some((r) => r.medianInputTokens === 999)).toBe(false)

  const one = (await (
    await app.request(`/api/projects/${id}/usage?window=1`)
  ).json()) as UsageResponse
  expect(one.roles).toEqual([
    {
      role: 'build',
      model: 'm1',
      calls: 1,
      runs: 1,
      medianInputTokens: 200,
      medianOutputTokens: 20,
      totalCost: 2,
      medianCostPerRun: 2,
      costShare: 1,
    },
  ])
})

it('returns per-run role costs from the runs API', async () => {
  const { app } = setup([
    { runId: 1, role: 'build', model: 'm1', inputTokens: 100, outputTokens: 10, costUsd: 1 },
    { runId: 1, role: 'fix', model: 'm1', inputTokens: 300, outputTokens: 30, costUsd: 0.5 },
    { runId: 1, role: 'review', model: 'm2', inputTokens: 50, outputTokens: 5, costUsd: null },
    { runId: 2, role: 'build', model: 'm1', inputTokens: 200, outputTokens: 20, costUsd: 2 },
    { runId: 2, role: 'holdout', model: 'm2', inputTokens: 40, outputTokens: 4, costUsd: 0.5 },
    { runId: 2, role: 'plan', model: 'm2', inputTokens: 8, outputTokens: 2, costUsd: null },
  ])
  const id = await projectId(app)
  const body = (await (await app.request(`/api/projects/${id}/runs`)).json()) as RunsResponse
  expect(body.runs.find((r) => r.id === 1)?.roleCosts).toEqual({
    build: 1,
    fix: 0.5,
    holdout: null,
    review: null,
  })
  expect(body.runs.find((r) => r.id === 2)?.roleCosts).toEqual({
    build: 2,
    fix: null,
    holdout: 0.5,
    review: null,
  })
})

it('accepts a database without a usage table', async () => {
  const { app, dir } = setup([
    { runId: 1, role: 'build', model: 'm1', inputTokens: 100, outputTokens: 10, costUsd: 1 },
  ])
  const id = await projectId(app)
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec('DROP TABLE usage')
  db.close()
  const usage = await app.request(`/api/projects/${id}/usage`)
  expect(usage.status).toBe(200)
  expect(((await usage.json()) as UsageResponse).roles).toEqual([])
  const runs = (await (await app.request(`/api/projects/${id}/runs`)).json()) as RunsResponse
  for (const run of runs.runs) {
    expect(run.roleCosts).toEqual({ build: null, fix: null, holdout: null, review: null })
  }
})

it('validates window and project', async () => {
  const { app } = setup()
  const id = await projectId(app)
  for (const bad of ['0', '501', 'abc', '-1']) {
    expect((await app.request(`/api/projects/${id}/usage?window=${bad}`)).status).toBe(400)
  }
  const res = await app.request('/api/projects/nope/usage')
  expect(res.status).toBe(404)
  expect(await res.json()).toHaveProperty('error')
})
