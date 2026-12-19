import { Hono } from 'hono'
import type { Health, ProjectsResponse } from '../shared/types'
import { listProjects } from './projects'
import { expandHome } from './roots'

export function createApp(roots: readonly string[], configPath: string): Hono {
  const expanded = roots.map((r) => expandHome(r))
  const app = new Hono()
  app.get('/api/health', (c) => {
    const body: Health = { ok: true, roots: [...expanded] }
    return c.json(body)
  })
  app.get('/api/projects', (c) => {
    const body: ProjectsResponse = {
      roots: [...expanded],
      configPath,
      projects: listProjects(expanded),
    }
    return c.json(body)
  })
  return app
}
