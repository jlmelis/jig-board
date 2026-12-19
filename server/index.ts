import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './app'
import { loadRoots } from './config'

const { roots, source, warning, configPath } = loadRoots(process.argv.slice(2), process.env)
if (warning) console.warn(warning)
if (!roots.length) {
  console.warn(
    `jig-board: no folders to scan. Pass them as arguments, set JIG_BOARD_ROOTS, or list them in ${configPath}.`,
  )
} else {
  const from = source === 'config file' ? configPath : source === 'arguments' ? 'arguments' : source
  console.log(`jig-board: scanning ${roots.join(', ')} (from ${from})`)
}

const app = createApp(roots, configPath)
app.use('/*', serveStatic({ root: './dist' }))
app.get('*', serveStatic({ path: './dist/index.html' }))

const port = Number(process.env.PORT ?? 4317)
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`jig-board on http://localhost:${info.port}`)
})
