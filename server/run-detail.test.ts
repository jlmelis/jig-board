import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ProjectsResponse, RunDetailResponse } from '../shared/types'
import { createApp } from './app'

const schema = readFileSync('test/fixtures/jig-schema.sql', 'utf8')

async function setup() {
  const root = mkdtempSync(join(tmpdir(), 'board-detail-'))
  const dir = join(root, 'proj')
  mkdirSync(join(dir, '.jig'), { recursive: true })
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(schema)
  db.exec(`
    INSERT INTO runs (id, intent_title, intent_digest, intent_text, has_checks, profile, started_at,
      outcome, rounds, holdout_tests, holdout_failures, holdout_errors, holdout_retried, pr_url)
      VALUES (1, 'T', 'd', 'line one
<b>line two</b>', 0, 'p', 100, 'published', 2, 5, 1, 0, 1, 'http://pr/1');
    INSERT INTO runs (id, intent_title, intent_digest, intent_text, has_checks, profile, started_at)
      VALUES (2, 'U', 'd', 'x', 0, 'p', 200);
    INSERT INTO rounds VALUES (1, 1, 0, 0, 12.5, 0), (1, 2, 1, 1, 3, 1);
    INSERT INTO gate_results VALUES (1, 1, 'lint', 'cmd', 0, 1.5), (1, 1, 'test', 'cmd', 1, 2),
      (1, 2, 'lint', 'cmd', 1, 1);
    INSERT INTO findings (run_id, file, line, severity, note)
      VALUES (1, 'a.ts', 3, 'high', 'bad'), (1, 'b.ts', NULL, 'low', 'meh');
  `)
  db.close()
  const app = createApp([root])
  const body = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  return { app, id: body.projects[0]?.id ?? '', dir }
}

it('returns the run with rounds, holdout, findings and intent', async () => {
  const { app, id } = await setup()
  const res = await app.request(`/api/projects/${id}/runs/1`)
  expect(res.status).toBe(200)
  const body = (await res.json()) as RunDetailResponse
  expect(body.run).toMatchObject({ id: 1, title: 'T', prUrl: 'http://pr/1' })
  expect(body.intent).toBe('line one\n<b>line two</b>')
  expect(body.holdout).toEqual({ tests: 5, failures: 1, errors: 0, retried: true })
  expect(body.rounds).toEqual([
    {
      round: 1,
      agentSec: 12.5,
      agentRc: 0,
      timedOut: false,
      gates: [
        { name: 'lint', kind: 'cmd', passed: false, durationSec: 1.5 },
        { name: 'test', kind: 'cmd', passed: true, durationSec: 2 },
      ],
    },
    {
      round: 2,
      agentSec: 3,
      agentRc: 1,
      timedOut: true,
      gates: [{ name: 'lint', kind: 'cmd', passed: true, durationSec: 1 }],
    },
  ])
  expect(body.findings).toEqual([
    { file: 'a.ts', line: 3, severity: 'high', note: 'bad', pass: 1 },
    { file: 'b.ts', line: null, severity: 'low', note: 'meh', pass: 1 },
  ])
})

it('has null holdout and empty lists when nothing ran', async () => {
  const { app, id } = await setup()
  const body = (await (await app.request(`/api/projects/${id}/runs/2`)).json()) as RunDetailResponse
  expect(body).toMatchObject({ holdout: null, rounds: [], findings: [], withdrawals: [] })
})

it('splits findings by pass and lists withdrawn holdout tests', async () => {
  const { app, id, dir } = await setup()
  const db = new Database(join(dir, '.jig', 'jig.db'))
  db.exec(`INSERT INTO findings (run_id, file, line, severity, note, pass, kind) VALUES
    (2, 'c.ts', 1, 'high', 'second', 2, 'finding'),
    (2, 'test_x', NULL, '', 'flaky', 1, 'withdrawal')`)
  db.close()
  const body = (await (await app.request(`/api/projects/${id}/runs/2`)).json()) as RunDetailResponse
  expect(body.findings).toEqual([
    { file: 'c.ts', line: 1, severity: 'high', note: 'second', pass: 2 },
  ])
  expect(body.withdrawals).toEqual([{ file: 'test_x', note: 'flaky' }])
})

it('treats every row as a pass-1 finding when findings lacks pass and kind', async () => {
  const root = mkdtempSync(join(tmpdir(), 'board-detail-old-'))
  mkdirSync(join(root, 'proj', '.jig'), { recursive: true })
  const db = new Database(join(root, 'proj', '.jig', 'jig.db'))
  db.exec(schema.replace(/,\s*pass INTEGER[^,]*,\s*kind TEXT[^\n]*/, ''))
  db.exec(`DROP TABLE findings;
    CREATE TABLE findings (run_id INTEGER NOT NULL, file TEXT NOT NULL, line INTEGER, severity TEXT NOT NULL, note TEXT NOT NULL);
    ALTER TABLE runs ADD COLUMN tester_profile TEXT;
    INSERT INTO runs (id, intent_title, intent_digest, intent_text, has_checks, profile, started_at, tester_profile)
      VALUES (1, 'T', 'd', 'x', 0, 'p', 1, 't');
    INSERT INTO findings VALUES (1, 'a.ts', 2, 'low', 'n')`)
  db.close()
  const app = createApp([root])
  const list = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  const body = (await (
    await app.request(`/api/projects/${list.projects[0]?.id}/runs/1`)
  ).json()) as RunDetailResponse
  expect(body.findings).toEqual([{ file: 'a.ts', line: 2, severity: 'low', note: 'n', pass: 1 }])
  expect(body.withdrawals).toEqual([])
})

it('404s for unknown project or run', async () => {
  const { app, id } = await setup()
  for (const url of [
    `/api/projects/nope/runs/1`,
    `/api/projects/${id}/runs/99`,
    `/api/projects/${id}/runs/abc`,
  ]) {
    const res = await app.request(url)
    expect(res.status).toBe(404)
    expect(await res.json()).toHaveProperty('error')
  }
})
