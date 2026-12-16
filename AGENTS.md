# AGENTS.md: jig-board

jig-board is a local, read-only dashboard for jig's run databases. It scans
folders for projects that contain `.jig/jig.db` and shows their runs, costs,
signals and review findings. It never writes to a jig database.

## Stack

- **Node 22+, TypeScript (strict), ESM.** One package, no monorepo.
- **Web:** React + Vite, React Router, Tailwind CSS v4. Code in `src/`.
- **API:** Hono on `@hono/node-server`, run with `tsx`. Code in `server/`.
  `server/app.ts` builds the app (testable with `app.request()`); `server/index.ts`
  only starts it.
- **Database:** `better-sqlite3`, always opened with `{ readonly: true, fileMustExist: true }`.
- **Shared API types** in `shared/`: the server's responses and the web's fetch
  code both use them, so the contract has one definition.
- **Tests:** Vitest, colocated as `*.test.ts(x)`. Testing Library for components.

## Commands

```bash
npm ci                 # first, if node_modules is missing
npm run typecheck
npm run lint
npm run format:check   # npm run format to fix
npm test
npm run knip           # unused files, exports and dependencies
npm run build
npm run dev:api -- ~/code    # API on :4317, scanning ~/code
npm run dev:web              # Vite on :5173, proxies /api to :4317
```

All gates must pass before you finish.

## How we build

- **Small modules, one job each.** Pure logic (scanning rules, rate maths, date
  bucketing) lives in plain functions with no I/O, separate from the route or
  component that uses it, and gets the most tests.
- **No `any`, no non-null `!` to silence the compiler.** Validate data at the edge
  (database rows, query params) and pass typed values inward.
- **Errors are values the user can act on.** The API returns `{ error: string }`
  with a fitting status; the UI says what happened and what to do next. Never a
  blank page or a stack trace.
- **Dependencies:** use what is installed. `package.json` is protected, so adding a
  dependency needs the intent's permission. Charts are hand-built SVG.
- **jig's data:** the schema is `test/fixtures/jig-schema.sql`, and every metric
  and signal must match `docs/jig-signals.md` exactly. Treat both as read-only
  references. Times in the database are Unix epoch seconds.

## Tests

- Test behavior through public functions, API routes (`app.request()`) and what a
  user sees (Testing Library queries by role and text), not internals.
- Build test databases in a temp folder from `test/fixtures/jig-schema.sql`, with
  only the rows the test needs. Never depend on a real `~/code` or the network.
- Component tests start with `// @vitest-environment jsdom`.

## Design

Slick and modern, calm rather than flashy: think Linear or Vercel's dashboards.

- **Both themes, always.** Use the semantic color tokens from `src/index.css`
  (`bg-surface`, `bg-raised`, `text-fg`, `text-muted`, `border-line`, `text-accent`,
  and `ok` / `warn` / `bad` for states), never raw palette colors or `dark:`
  overrides. Then light and dark both work by construction. The theme is
  `system | light | dark`, stored in `localStorage.theme`, applied as the `dark`
  class on `<html>` (see the no-flash script in `index.html`).
- **Type and spacing:** system font stack, `tabular-nums` for every number, a
  4px spacing rhythm, generous whitespace, one accent color.
- **Every view has loading, empty and error states.** Loading uses skeletons
  shaped like the content, not spinners.
- **Accessible:** semantic HTML, keyboard reachable with visible focus rings,
  contrast AA in both themes, `prefers-reduced-motion` respected, usable at 360px.
- **Numbers read well:** costs as `$0.00`, rates as whole percents, times as
  relative ("3 hours ago") with the exact time on hover, `—` for unknown.

## Layout

```text
server/    app.ts (routes), index.ts (start), one module per concern (scan, queries, stats)
shared/    API types
src/       React app: routes/, components/, lib/ (fetch helpers, formatting)
docs/      jig-signals.md (metric definitions)
test/      fixtures/jig-schema.sql
```
