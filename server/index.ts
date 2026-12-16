import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './app'

const args = process.argv.slice(2)
const roots = (args.length ? args : (process.env.JIG_BOARD_ROOTS ?? '').split(':')).filter(Boolean)
if (!roots.length) {
  console.warn('jig-board: no folders to scan. Pass them as arguments or set JIG_BOARD_ROOTS.')
}

const app = createApp(roots)
app.use('/*', serveStatic({ root: './dist' }))
app.get('*', serveStatic({ path: './dist/index.html' }))

const port = Number(process.env.PORT ?? 4317)
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`jig-board on http://localhost:${info.port}`)
})
