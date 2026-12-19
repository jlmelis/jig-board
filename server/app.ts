import { Hono } from 'hono'
import type { Health, ProjectsResponse, RunsResponse } from '../shared/types'
import { listProjects } from './projects'
import { expandHome } from './roots'
import { parseLimit, readRuns } from './runs'

export function createApp(roots: readonly string[]): Hono {
  const expanded = roots.map((r) => expandHome(r))
  const app = new Hono()
  app.get('/api/health', (c) => {
    const body: Health = { ok: true, roots: [...expanded] }
    return c.json(body)
  })
  app.get('/api/projects', (c) => {
    const body: ProjectsResponse = { roots: [...expanded], projects: listProjects(expanded) }
    return c.json(body)
  })
  app.get('/api/projects/:id/runs', (c) => {
    const limit = parseLimit(c.req.query('limit'))
    if (limit === null) {
      return c.json({ error: 'limit must be a whole number from 1 to 500.' }, 400)
    }
    const runs = readRuns(expanded, c.req.param('id'), limit)
    if (runs === null) {
      return c.json({ error: 'Unknown project. Go back to the projects list and pick one.' }, 404)
    }
    const body: RunsResponse = { runs }
    return c.json(body)
  })
  return app
}
