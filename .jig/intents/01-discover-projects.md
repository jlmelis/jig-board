# Discover jig projects (API)

Add `GET /api/projects`, returning `{ roots, projects }`.

`roots` are the folders the server was started with (command-line arguments, else
`JIG_BOARD_ROOTS` split on `:`), with a leading `~` expanded to the home folder.

A project is a folder containing `.jig/jig.db`: a root itself, or a folder up to two
levels below a root. While scanning, skip `node_modules` and hidden folders, do not
follow symlinks, and treat a missing or unreadable root as having no projects
(not an error).

Each project: `{ id, name, path, runs, lastRunAt, error? }`.
- `name` is the folder name; `path` the absolute folder path.
- `id` is stable for the same path and safe in a URL.
- `runs` is the number of rows in `runs`; `lastRunAt` the latest `started_at` as an
  ISO string, or null with no runs.
- Databases are opened read-only. One that cannot be read is still listed, with
  `runs: 0` and an `error` message.

Sort by `lastRunAt`, newest first; projects with no runs last, by name.

Once `better-sqlite3` is in use, remove it and `@types/better-sqlite3` from
`ignoreDependencies` in `knip.json`.

## Allow
- `knip.json`
