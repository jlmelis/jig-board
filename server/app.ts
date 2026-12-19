import { Hono } from 'hono'
import type {
  CostsResponse,
  Health,
  ProjectsResponse,
  QualityResponse,
  RunDetailResponse,
  RunsResponse,
  SignalsResponse,
  SummaryResponse,
} from '../shared/types'
import { readCosts } from './costs'
import { describeDbError } from './db-errors'
import { listProjects } from './projects'
import { readQuality } from './quality'
import { expandHome } from './roots'
import { readRunDetail } from './run-detail'
import { parseLimit, readRuns } from './runs'
import { readSignals } from './signals'
import { parseWindow, readSummary } from './summary'

export function createApp(roots: readonly string[]): Hono {
  const expanded = roots.map((r) => expandHome(r))
  const app = new Hono()
  app.get('/api/health', (c) => {
    const body: Health = { ok: true, roots: [...expanded] }
    return c.json(body)
  })
  app.get('/api/projects', (c) => {
    const body: ProjectsResponse = {
      roots: [...expanded],
      projects: listProjects(expanded),
    }
    return c.json(body)
  })
  app.get('/api/projects/:id/runs', (c) => {
    const limit = parseLimit(c.req.query('limit'))
    if (limit === null) {
      return c.json({ error: 'limit must be a whole number from 1 to 500.' }, 400)
    }
    try {
      const body: RunsResponse | null = readRuns(expanded, c.req.param('id'), limit)
      if (body === null) {
        return c.json({ error: 'Unknown project. Go back to the projects list and pick one.' }, 404)
      }
      return c.json(body)
    } catch (e) {
      const failure = describeDbError(e)
      return c.json({ error: failure.message }, failure.status)
    }
  })
  app.get('/api/projects/:id/runs/:runId', (c) => {
    const runId = c.req.param('runId')
    try {
      const body: RunDetailResponse | null = /^\d+$/.test(runId)
        ? readRunDetail(expanded, c.req.param('id'), Number(runId))
        : null
      if (body === null) {
        return c.json(
          { error: 'Unknown project or run. Go back to the runs list and pick one.' },
          404,
        )
      }
      return c.json(body)
    } catch (e) {
      const failure = describeDbError(e)
      return c.json({ error: failure.message }, failure.status)
    }
  })
  app.get('/api/projects/:id/summary', (c) => {
    const window = parseWindow(c.req.query('window'))
    if (window === null) {
      return c.json({ error: 'window must be a whole number from 1 to 500.' }, 400)
    }
    try {
      const body: SummaryResponse | null = readSummary(expanded, c.req.param('id'), window)
      if (body === null) {
        return c.json({ error: 'Unknown project. Go back to the projects list and pick one.' }, 404)
      }
      return c.json(body)
    } catch (e) {
      const failure = describeDbError(e)
      return c.json({ error: failure.message }, failure.status)
    }
  })
  app.get('/api/projects/:id/signals', (c) => {
    const window = parseWindow(c.req.query('window'))
    if (window === null) {
      return c.json({ error: 'window must be a whole number from 1 to 500.' }, 400)
    }
    try {
      const body: SignalsResponse | null = readSignals(expanded, c.req.param('id'), window)
      if (body === null) {
        return c.json({ error: 'Unknown project. Go back to the projects list and pick one.' }, 404)
      }
      return c.json(body)
    } catch (e) {
      const failure = describeDbError(e)
      return c.json({ error: failure.message }, failure.status)
    }
  })
  app.get('/api/projects/:id/quality', (c) => {
    const window = parseWindow(c.req.query('window'))
    if (window === null) {
      return c.json({ error: 'window must be a whole number from 1 to 500.' }, 400)
    }
    try {
      const body: QualityResponse | null = readQuality(expanded, c.req.param('id'), window)
      if (body === null) {
        return c.json({ error: 'Unknown project. Go back to the projects list and pick one.' }, 404)
      }
      return c.json(body)
    } catch (e) {
      const failure = describeDbError(e)
      return c.json({ error: failure.message }, failure.status)
    }
  })
  app.get('/api/projects/:id/costs', (c) => {
    try {
      const body: CostsResponse | null = readCosts(expanded, c.req.param('id'))
      if (body === null) {
        return c.json({ error: 'Unknown project. Go back to the projects list and pick one.' }, 404)
      }
      return c.json(body)
    } catch (e) {
      const failure = describeDbError(e)
      return c.json({ error: failure.message }, failure.status)
    }
  })
  app.all('/api/*', (c) => c.json({ error: 'Unknown API path.' }, 404))
  return app
}
