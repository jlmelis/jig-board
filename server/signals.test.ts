import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ProjectsResponse, SignalsResponse } from '../shared/types'
import { createApp } from './app'
import { computeSignals, mostCommon, type SignalRow } from './signal-rules'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

const row = (o: Partial<SignalRow> = {}): SignalRow => ({
  outcome: 'published',
  hasChecks: true,
  vacuousChecks: 0,
  holdoutTests: null,
  holdoutErrors: null,
  holdoutRetried: false,
  reviewHit: null,
  prState: null,
  handEditLines: null,
  ...o,
})

const find = (rows: SignalRow[], key: string, ff: string[] = []) => {
  const s = computeSignals(rows, ff).find((x) => x.key === key)
  if (!s) throw new Error(`no signal ${key}`)
  return s
}

it('fires only above the threshold with enough samples, else ok or wait', () => {
  const mk = (n: number, capped: number) =>
    Array.from({ length: n }, (_, i) => row({ outcome: i < capped ? 'gate_cap' : 'published' }))
  expect(find(mk(10, 3), 'round_cap').state).toBe('fire')
  expect(find(mk(10, 2), 'round_cap')).toMatchObject({ state: 'ok', value: 0.2, hits: 2 })
  expect(find(mk(9, 9), 'round_cap')).toMatchObject({ state: 'wait', samples: 9 })
  expect(find([], 'round_cap')).toMatchObject({ state: 'wait', value: null })
})

it('applies each rate sample subset', () => {
  const rows = [
    row({ holdoutTests: 0, holdoutRetried: false }),
    row({ holdoutTests: 4, holdoutRetried: true, holdoutErrors: 1 }),
    row({ hasChecks: false }),
    row({ prState: 'MERGED', handEditLines: 3 }),
    row({ prState: 'CLOSED', reviewHit: 0 }),
    row({ prState: 'MERGED', reviewHit: 1 }),
  ]
  expect(find(rows, 'holdout_invalid')).toMatchObject({ hits: 2, samples: 2 })
  expect(find(rows, 'holdout_fail')).toMatchObject({ hits: 1, samples: 1 })
  expect(find(rows, 'vacuous_checks')).toMatchObject({ samples: 5 })
  expect(find(rows, 'no_checks')).toMatchObject({ hits: 1, samples: 6 })
  expect(find(rows, 'review_miss')).toMatchObject({ hits: 1, samples: 2 })
  expect(find(rows, 'hand_edit')).toMatchObject({ hits: 1, samples: 2 })
  expect(find(rows, 'closed_unmerged')).toMatchObject({ hits: 1, samples: 3 })
})

it('first_failure uses the most common gate as subject', () => {
  expect(mostCommon([])).toBeNull()
  const ff = ['lint', 'test', 'lint', 'lint', 'test', 'lint', 'lint', 'x', 'lint', 'lint']
  expect(find([], 'first_failure', ff)).toMatchObject({
    subject: 'lint',
    hits: 7,
    samples: 10,
    state: 'fire',
  })
  expect(find([], 'first_failure').subject).toBeUndefined()
})

async function setup() {
  const root = mkdtempSync(join(tmpdir(), 'board-signals-'))
  const dir = join(root, 'proj')
  mkdirSync(join(dir, '.jig'), { recursive: true })
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(schema)
  const run = db.prepare(
    `INSERT INTO runs (id, profile, intent_title, intent_digest, intent_text, has_checks,
       outcome, started_at) VALUES (?, 'p', 't', 'd', 'x', 1, ?, 0)`,
  )
  const gate = db.prepare(
    `INSERT INTO gate_results (run_id, round, name, kind, passed, duration_sec)
     VALUES (?, ?, ?, 'cmd', ?, 1)`,
  )
  // Run 1 is outside a window of 3. Runs 2-4 are in it; 5 is unfinished.
  run.run(1, 'gate_cap')
  gate.run(1, 1, 'old', 0)
  run.run(2, 'gate_cap')
  gate.run(2, 1, 'typecheck', 0)
  gate.run(2, 1, 'lint', 0)
  run.run(3, 'published')
  gate.run(3, 1, 'lint', 0)
  gate.run(3, 2, 'test', 0)
  run.run(4, 'published')
  gate.run(4, 1, 'lint', 1)
  run.run(5, null)
  db.close()
  const app = createApp([root])
  const list = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  return { app, id: list.projects[0]?.id ?? '' }
}

it('serves signals over the window of finished runs', async () => {
  const { app, id } = await setup()
  const res = await app.request(`/api/projects/${id}/signals?window=3`)
  const body = (await res.json()) as SignalsResponse
  expect(body.window).toBe(3)
  const get = (k: string) => body.signals.find((s) => s.key === k)
  expect(get('round_cap')).toMatchObject({ hits: 1, samples: 3, state: 'wait' })
  expect(get('first_failure')).toMatchObject({ hits: 1, samples: 2, subject: 'typecheck' })
  expect(body.signals).toHaveLength(14)
})

it('reads a database that still has the tester columns', async () => {
  const root = mkdtempSync(join(tmpdir(), 'board-signals-old-'))
  mkdirSync(join(root, 'proj', '.jig'), { recursive: true })
  const db = new Database(join(root, 'proj', '.jig', 'jig.db'))
  db.exec(schema)
  db.exec(`ALTER TABLE runs ADD COLUMN tester_profile TEXT;
    ALTER TABLE runs ADD COLUMN tester_rounds INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE runs ADD COLUMN locked_tests INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE runs ADD COLUMN test_edits INTEGER NOT NULL DEFAULT 0;
    INSERT INTO runs (intent_title, intent_digest, intent_text, has_checks, profile, started_at, outcome, tester_profile)
      VALUES ('t', 'd', 'x', 1, 'p', 1, 'tester_error', 't')`)
  db.close()
  const app = createApp([root])
  const list = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  const id = list.projects[0]?.id ?? ''
  for (const p of ['signals', 'runs', 'summary', 'costs', 'runs/1']) {
    expect((await app.request(`/api/projects/${id}/${p}`)).status).toBe(200)
  }
})

it('rejects a bad window and unknown projects', async () => {
  const { app, id } = await setup()
  expect((await app.request(`/api/projects/${id}/signals?window=0`)).status).toBe(400)
  expect((await app.request('/api/projects/nope/signals')).status).toBe(404)
})
