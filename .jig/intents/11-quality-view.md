# Quality: hand edits and review hits

On `/p/:id`, add a Quality section, computed with the definitions in
`docs/jig-signals.md` over the last 30 finished runs:

- share of merged runs that needed hand edits: overall, split by whether a reviewer
  ran (`reviewer_profile` set or not), and split by whether a tester ran;
- review hit rate: among scored runs (`review_hit` not null), the share where the
  reviewer flagged a file you then edited.

Show each as a percentage with its sample count. With fewer than 10 samples, show
`—` and "waiting for data (n/10)" instead of a percentage.
