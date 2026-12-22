# jig's metrics and signals (reference)

jig-board must compute these exactly as `jig stats` does. Source: jig's
`src/jig/stats.py` and `src/jig/signals.py`. Schema: `test/fixtures/jig-schema.sql`.

## The window

The last **N finished runs** (default N = 30): rows of `runs` with `outcome IS NOT
NULL`, ordered by `id` descending, limit N. Every rate below is over this window.

## Rates

A rate is `hits / samples`; with 0 samples its value is null.

| key                 | samples (subset of the window)       | hit when                                    |
| ------------------- | ------------------------------------ | ------------------------------------------- |
| `round_cap`         | all                                  | `outcome = 'gate_cap'`                      |
| `no_changes`        | all                                  | `outcome = 'no_changes'`                    |
| `timeout`           | all                                  | `outcome = 'timeout'`                       |
| `agent_error`       | all                                  | `outcome = 'agent_error'`                   |
| `cost_cap`          | all                                  | `outcome = 'cost_cap'`                      |
| `stalled`           | all                                  | `outcome = 'stalled'`                       |
| `no_checks`         | all                                  | `has_checks = 0`                            |
| `vacuous_checks`    | `has_checks = 1`                     | `vacuous_checks > 0`                        |
| `holdout_fail`      | `holdout_tests` not null **and** > 0 | `holdout_retried = 1`                       |
| `holdout_invalid`   | `holdout_tests` not null             | `holdout_tests = 0` or `holdout_errors > 0` |
| `holdout_withdrawn` | `holdout_tests` not null             | `holdout_withdrawn > 0`                     |
| `review_fix`        | `review_fix_resolved` not null       | `review_fix_resolved = 1`                   |
| `review_miss`       | `review_hit` not null                | `review_hit = 0`                            |
| `hand_edit`         | `pr_state = 'MERGED'`                | `COALESCE(hand_edit_lines, 0) > 0`          |
| `closed_unmerged`   | `pr_state IN ('MERGED','CLOSED')`    | `pr_state = 'CLOSED'`                       |

`holdout_withdrawn` and `review_fix` are rates only; no signal rule uses them.

**`first_failure`** is different. For each run in the window, take the first failing
gate of round 1: rows of `gate_results` with `round = 1 AND passed = 0`, ordered by
`run_id`, then by insertion order (`rowid`); keep the first per run. Runs with no
failing round-1 gate contribute nothing. The subject is the most common gate name;
hits = its count, samples = the number of runs that contributed.

## Per-profile numbers (grouped by `profile`, the builder)

- **green** outcomes: `published`, `committed`, `publish_error`.
- **runs**: rows for the profile. **greenRate**: green / runs.
- **firstPassRate**: green with `rounds = 1`, over runs.
- **medianRounds**: median of `rounds` (mean of the two middle values when even).
- **medianMinutes**: median of `(finished_at - started_at) / 60` over rows with `finished_at`.
- **costPerGreen**: sum of non-null `cost_usd` divided by the green count; null when
  no row has a cost or there are no green runs.

## Signal rules

A rule's state is **fire** when samples >= min samples and value > threshold, **ok**
when samples >= min samples otherwise, and **wait** when samples < min samples.

| key               | threshold | min samples | advice                                                                                                                                                                     |
| ----------------- | --------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `holdout_fail`    | 20%       | 10          | The builder's own tests often miss cases the reviewer's hidden tests catch. Consider tests written before the build (an earlier tester is in git history, commit 8c93ebc). |
| `holdout_invalid` | 20%       | 5           | The reviewer's holdout tests often fail to run against the code. Check test_command and test_paths, or try a stronger reviewer profile.                                    |
| `review_miss`     | 50%       | 10          | The reviewer rarely flags the files you end up fixing by hand. Retune its prompt with real misses, or drop the review step: it is not earning its cost.                    |
| `cost_cap`        | 10%       | 10          | Runs hit max_cost_usd. Split intents or use a cheaper builder; raise the cap only if those runs were still converging.                                                     |
| `stalled`         | 15%       | 10          | Builders retry into the same failure. Make that gate's output clearer, or route these intents to a stronger builder.                                                       |
| `round_cap`       | 25%       | 10          | Runs exhaust their rounds. Route these intents to a stronger profile or make them smaller; if it persists on the strongest profile, add a planning step.                   |
| `no_changes`      | 15%       | 10          | Agents often change nothing: intents are ambiguous. Add a clarify/planning step.                                                                                           |
| `timeout`         | 10%       | 10          | Agents hit agent_timeout_sec. Split intents or raise the budget.                                                                                                           |
| `agent_error`     | 10%       | 5           | Agents crash without changing anything: a profile or provider problem, not an intent problem. Check the failed round output under .jig/runs/<id>/.                         |
| `first_failure`   | 50%       | 10          | One gate fails first in most runs. Put it in AGENTS.md as a must-run, or add an auto-fix step (e.g. a formatter) before the gates.                                         |
| `vacuous_checks`  | 20%       | 5           | Intent checks already pass on the base, so they prove nothing. Write checks that fail before the change.                                                                   |
| `no_checks`       | 50%       | 10          | Most intents carry no checks; correctness rests on project gates alone.                                                                                                    |
| `hand_edit`       | 30%       | 10          | You hand-fix many merged PRs: the gates miss real problems. Add stronger checks.                                                                                           |
| `closed_unmerged` | 20%       | 10          | Many PRs are thrown away. Compare their intents with merged ones to see what is unclear.                                                                                   |

## Usage by role

From jig's `usage` table, restricted to the runs in the window.

- **Rows**: the `usage` rows of runs in the window. Roles, in this order: `build`,
  `fix`, `holdout`, `review`.
- **Entry**: one per (`role`, `model`); `model` may be null.
- **calls**: rows. **runs**: distinct `run_id`.
- **medianInputTokens** / **medianOutputTokens**: median over the rows.
- **totalCost**: sum of non-null `cost_usd`; null when none is known.
- **medianCostPerRun**: sum the non-null costs per run, then take the median over
  those runs; null when there are none.
- **costShare**: totalCost / the sum of every known cost in the window; null when
  totalCost is null or that sum is 0.
- **Order**: by role as above (roles jig does not know go last, by role name), then
  known costs before unknown, then total cost high to low, then model name.
- **Per-run role cost**: `SUM(cost_usd)` grouped by `run_id, role`.

## Older and newer databases

A column an older database lacks reads as null, or as its default when it has one.
