import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './app'
import { loadDotEnv } from './env'
import { chooseRoots } from './roots'

const envWarning = loadDotEnv()
if (envWarning) console.warn(envWarning)

const { roots, source } = chooseRoots({ args: process.argv.slice(2), env: process.env })
if (!roots.length) {
  console.warn(
    'jig-board: no folders to scan. Pass them as arguments or set JIG_BOARD_ROOTS (see .env.example).',
  )
} else {
  console.log(`jig-board: scanning ${roots.join(', ')} (from ${source})`)
}

const app = createApp(roots)
app.use('/*', serveStatic({ root: './dist' }))
app.get('*', serveStatic({ path: './dist/index.html' }))

const port = Number(process.env.PORT ?? 4317)
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`jig-board on http://localhost:${info.port}`)
})
