# Outcome badges

Show every run outcome as a badge, from one component used everywhere:

- good: `published`, `committed`
- needs attention: `gate_cap`, `stalled`, `cost_cap`, `tests_unmet`,
  `holdout_failed`, `no_changes`
- failed: `agent_error`, `timeout`, `tester_error`, `publish_error`
- neutral: null (in progress) or any outcome not listed

The label is the outcome with underscores as spaces ("in progress" for null). Use
the `ok`, `warn` and `bad` tokens so badges meet contrast AA in both themes.
