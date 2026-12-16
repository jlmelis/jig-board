# Runs API and table

Add `GET /api/projects/:id/runs?limit=N` (default 50, at most 500), newest first.
Each run: `{ id, title, outcome, rounds, profile, reviewerProfile, testerProfile,
costUsd, startedAt, finishedAt, prUrl, prState }`, with times as ISO strings and
null where unknown (`outcome` is null for a run in progress). An unknown project id
returns 404 with `{ error }`.

`/p/:id` shows the project's name and a table of its runs: id, title, outcome,
rounds, builder profile, cost (`$0.00`, `—` when unknown) and when it started.
Each row links to `/p/:id/runs/:runId` (a placeholder page is fine for now). On
narrow screens the table scrolls sideways; numbers are right-aligned.
