# jig-board

A local, read-only dashboard for jig run databases.
It scans folders for projects that contain `.jig/jig.db` and shows their runs,
costs, signals and review findings. It never writes to a jig database.

## Requirements

- Node 22 or newer
- One or more folders that hold jig projects (each with a `.jig/jig.db`)

## Run it

```bash
npm ci
npm run build
npm start -- ~/code
```

Then open <http://localhost:4317>.

`npm start` serves the built web app from `dist/` along with the API, so run
`npm run build` again after you pull changes.

### Choosing which folders to scan

Pass one or more folders as arguments:

```bash
npm start -- ~/code ~/work
```

Or set `JIG_BOARD_ROOTS` to a colon-separated list:

```bash
JIG_BOARD_ROOTS=~/code:~/work npm start
```

Or list them in `$XDG_CONFIG_HOME/jig-board/config.json` (`~/.config/jig-board/config.json`
when `XDG_CONFIG_HOME` is unset), so `npm start` needs no arguments:

```json
{ "roots": ["~/repos", "~/work"] }
```

Precedence: arguments, else `JIG_BOARD_ROOTS`, else the config file. The first
source that names at least one folder wins; sources are not merged. A leading `~`
is expanded. A missing config file is fine; an invalid one prints a warning and
jig-board starts with no folders. On start it logs which folders it scans and
where they came from. `GET /api/projects` returns the file's path as `configPath`.

jig-board finds a project when
`.jig/jig.db` is in a root folder or up to two levels below it. It skips hidden
folders, `node_modules` and symlinks.

### Changing the port

The server listens on port 4317. Set `PORT` to use another:

```bash
PORT=8080 npm start -- ~/code
```

## Develop

Run the API and the web app in two terminals:

```bash
npm run dev:api -- ~/code    # API on :4317, restarts on change
npm run dev:web              # Vite on http://localhost:5173, proxies /api to :4317
```

Open <http://localhost:5173> for hot reload.

### Checks

```bash
npm run typecheck
npm run lint
npm run format:check   # npm run format to fix
npm test
npm run knip           # unused files, exports and dependencies
npm run build
```

All of these must pass before a change is merged.

## Layout

```text
server/    Hono API: app.ts (routes), index.ts (start), scanning and queries
shared/    API types used by both server and web
src/       React app: routes/, components/, lib/
docs/      jig-signals.md (metric definitions)
test/      fixtures/jig-schema.sql
```

See `AGENTS.md` for coding conventions and design rules.
