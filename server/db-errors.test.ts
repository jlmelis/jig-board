import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { createApp } from './app'
import { describeDbError } from './db-errors'
import { describeListenError } from './listen-error'

const err = (code: string, message = 'x') => Object.assign(new Error(message), { code })

it('maps database errors to actionable messages', () => {
  expect(describeDbError(err('SQLITE_NOTADB'))).toMatchObject({ status: 422 })
  expect(describeDbError(err('SQLITE_CORRUPT'))).toMatchObject({ status: 422 })
  expect(describeDbError(err('SQLITE_BUSY'))).toMatchObject({ status: 503 })
  expect(describeDbError(err('SQLITE_LOCKED'))).toMatchObject({ status: 503 })
  const missing = describeDbError(err('SQLITE_ERROR', 'no such table: runs'))
  expect(missing.status).toBe(422)
  expect(missing.message).toMatch(/Update jig-board/)
  expect(describeDbError(new Error('boom'))).toEqual({
    status: 500,
    message: "Could not read this project's jig database: boom",
  })
})

it('answers unknown API paths with JSON 404', async () => {
  const res = await createApp([]).request('/api/nope')
  expect(res.status).toBe(404)
  expect(await res.json()).toEqual({ error: 'Unknown API path.' })
})

it('reports an unreadable database on every route', async () => {
  const root = mkdtempSync(join(tmpdir(), 'jb-'))
  mkdirSync(join(root, 'p', '.jig'), { recursive: true })
  writeFileSync(join(root, 'p', '.jig', 'jig.db'), 'not a database')
  const app = createApp([root])
  const list = (await (await app.request('/api/projects')).json()) as {
    projects: { id: string; error: string }[]
  }
  expect(list.projects[0]?.error).toMatch(/not a readable jig database/)
  for (const p of ['runs', 'runs/1', 'summary', 'signals', 'costs']) {
    const res = await app.request(`/api/projects/${list.projects[0]?.id}/${p}`)
    expect(res.status).toBe(422)
  }
})

it('explains why the server cannot listen', () => {
  expect(describeListenError(err('EADDRINUSE'), 4317)).toBe(
    'Port 4317 is in use: stop the other jig-board or set PORT to another port.',
  )
  expect(describeListenError(err('EACCES'), 80)).toMatch(/No permission/)
})
