# Signals

Add `GET /api/projects/:id/signals?window=30`, computing every signal in
`docs/jig-signals.md` exactly as jig does: for each, `{ key, hits, samples, value,
threshold, minSamples, state, advice, subject? }`, where `state` is `fire`, `ok` or
`wait`, and `subject` is the gate name for `first_failure`. Given the same database,
the numbers must match `jig stats`.

On `/p/:id`, a Signals section lists firing signals first (with their advice), then
ok, then waiting (showing samples against the minimum, like "3/10").
