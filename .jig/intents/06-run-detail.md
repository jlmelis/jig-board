# Run detail

Add `GET /api/projects/:id/runs/:runId` with the run plus:
- `rounds`: `{ round, agentSec, agentRc, timedOut, gates: [{ name, kind, passed, durationSec }] }`
- `holdout`: `{ tests, failures, errors, retried }`, or null when no reviewer ran
- `findings`: `{ file, line, severity, note }`
- `intent`: the intent text

Unknown project or run: 404 with `{ error }`.

`/p/:id/runs/:runId` shows the title and outcome badge, the intent as plain text
with line breaks kept (never rendered as HTML), a timeline of rounds with a
pass/fail chip per gate, the holdout result, findings grouped by severity (high
first), and the PR link when there is one.
