# Per-profile summary

Add `GET /api/projects/:id/summary?window=30`: for the last N finished runs, one
entry per builder profile with `runs`, `greenRate`, `firstPassRate`,
`medianRounds`, `medianMinutes` and `costPerGreen`, defined exactly as in
`docs/jig-signals.md` (null where the definition gives none).

Show the summary as a compact row of cards above the runs table on `/p/:id`.
