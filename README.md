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

Or set `JIG_BOARD_ROOTS` to a colon-separated list, so `npm start` needs no
arguments. The easiest place is a `.env` file next to `package.json`, which is
git-ignored; start from the example:

```bash
cp .env.example .env    # then edit JIG_BOARD_ROOTS
```

A variable set in your shell wins over `.env`, and arguments win over both. A
leading `~` is expanded. On start, jig-board logs which folders it scans and
where they came from.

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
