import { Hono } from 'hono'
import type { Health } from '../shared/types'

export function createApp(roots: readonly string[]): Hono {
  const app = new Hono()
  app.get('/api/health', (c) => {
    const body: Health = { ok: true, roots: [...roots] }
    return c.json(body)
  })
  return app
}
