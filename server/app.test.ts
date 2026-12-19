import { expect, it } from 'vitest'
import { createApp } from './app'

it('reports health and the folders it scans', async () => {
  const res = await createApp(['/tmp/a'], '/tmp/c.json').request('/api/health')
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ ok: true, roots: ['/tmp/a'] })
})

it('returns the config path from /api/projects', async () => {
  const res = await createApp([], '/tmp/c.json').request('/api/projects')
  expect(await res.json()).toEqual({ roots: [], configPath: '/tmp/c.json', projects: [] })
})
