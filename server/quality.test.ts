import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ProjectsResponse, QualityResponse } from '../shared/types'
import { createApp } from './app'
import { computeQuality, type QualityRow } from './quality-rules'

const row = (o: Partial<QualityRow> = {}): QualityRow => ({
  prState: 'MERGED',
  reviewerProfile: null,
  handEditLines: null,
  reviewHit: null,
  reviewFixResolved: null,
  ...o,
})

it('splits hand edits by reviewer and counts review rates', () => {
  const q = computeQuality([
    row({ reviewerProfile: 'r', handEditLines: 3, reviewHit: 1, reviewFixResolved: 1 }),
    row({ reviewerProfile: 'r', reviewHit: 0, reviewFixResolved: 0 }),
    row({ reviewerProfile: '' }),
    row({ prState: 'OPEN', handEditLines: 9 }),
  ])
  expect(q.handEdit.all).toEqual({ hits: 1, samples: 3, value: 1 / 3 })
  expect(q.handEdit.reviewerOn).toMatchObject({ hits: 1, samples: 2 })
  expect(q.handEdit.reviewerOff).toMatchObject({ hits: 0, samples: 1 })
  expect(q.reviewHit).toMatchObject({ hits: 1, samples: 2 })
  expect(q.reviewFix).toMatchObject({ hits: 1, samples: 2 })
  expect(computeQuality([]).reviewHit).toEqual({ hits: 0, samples: 0, value: null })
})

it('serves /quality with window validation and 404', async () => {
  const root = mkdtempSync(join(tmpdir(), 'jb-q-'))
  mkdirSync(join(root, 'p', '.jig'), { recursive: true })
  const db = new Database(join(root, 'p', '.jig', 'jig.db'))
  db.exec(readFileSync('test/fixtures/jig-schema.sql', 'utf8'))
  const ins = db.prepare(
    `INSERT INTO runs (id, intent_title, intent_digest, intent_text, has_checks, profile, started_at, finished_at, outcome, pr_state, hand_edit_lines)
     VALUES (?, 't', 'd', 'x', 0, 'p', 1, 2, ?, 'MERGED', ?)`,
  )
  ins.run(1, 'published', 5)
  ins.run(2, 'published', 0)
  ins.run(3, null, 5)
  db.close()
  const app = createApp([root])
  const { projects } = (await (await app.request('/api/projects')).json()) as ProjectsResponse
  const id = projects[0]?.id ?? ''
  const q = (await (await app.request(`/api/projects/${id}/quality`)).json()) as QualityResponse
  expect(q.window).toBe(30)
  expect(q.handEdit.all).toEqual({ hits: 1, samples: 2, value: 0.5 })
  expect(q.reviewFix.value).toBeNull()
  expect((await app.request(`/api/projects/${id}/quality?window=0`)).status).toBe(400)
  expect((await app.request('/api/projects/nope/quality')).status).toBe(404)
})
