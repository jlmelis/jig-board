import type { Signal } from '../shared/types'

/** The columns of a finished run that the signals need. */
export type SignalRow = {
  outcome: string
  hasChecks: boolean
  vacuousChecks: number
  testEdits: number
  testerProfile: string | null
  holdoutTests: number | null
  holdoutErrors: number | null
  holdoutRetried: boolean
  reviewHit: number | null
  prState: string | null
  handEditLines: number | null
}

type Rate = { samples: (r: SignalRow) => boolean; hit: (r: SignalRow) => boolean }

const outcomeIs = (o: string) => (r: SignalRow) => r.outcome === o
const all = () => true
const hasTester = (r: SignalRow) => r.testerProfile !== null && r.testerProfile !== ''
const merged = (r: SignalRow) => r.prState === 'MERGED'
const handEdited = (r: SignalRow) => (r.handEditLines ?? 0) > 0

const RATES: Record<string, Rate> = {
  round_cap: { samples: all, hit: outcomeIs('gate_cap') },
  no_changes: { samples: all, hit: outcomeIs('no_changes') },
  timeout: { samples: all, hit: outcomeIs('timeout') },
  agent_error: { samples: all, hit: outcomeIs('agent_error') },
  cost_cap: { samples: all, hit: outcomeIs('cost_cap') },
  stalled: { samples: all, hit: outcomeIs('stalled') },
  no_checks: { samples: all, hit: (r) => !r.hasChecks },
  test_edits: { samples: all, hit: (r) => r.testEdits > 0 },
  vacuous_checks: { samples: (r) => r.hasChecks, hit: (r) => r.vacuousChecks > 0 },
  tester_error: { samples: hasTester, hit: outcomeIs('tester_error') },
  tests_unmet: { samples: hasTester, hit: outcomeIs('tests_unmet') },
  holdout_fail: {
    samples: (r) => r.holdoutTests !== null && r.holdoutTests > 0,
    hit: (r) => r.holdoutRetried,
  },
  holdout_invalid: {
    samples: (r) => r.holdoutTests !== null,
    hit: (r) => r.holdoutTests === 0 || (r.holdoutErrors ?? 0) > 0,
  },
  review_miss: { samples: (r) => r.reviewHit !== null, hit: (r) => r.reviewHit === 0 },
  hand_edit: { samples: merged, hit: handEdited },
  closed_unmerged: {
    samples: (r) => r.prState === 'MERGED' || r.prState === 'CLOSED',
    hit: (r) => r.prState === 'CLOSED',
  },
}

type Rule = { key: string; threshold: number; minSamples: number; advice: string }

/** Rules in the order of docs/jig-signals.md. */
const RULES: Rule[] = [
  {
    key: 'holdout_fail',
    threshold: 0.2,
    minSamples: 10,
    advice:
      "The builder's own tests often miss cases the reviewer's hidden tests catch. This is the trigger for the up-front tester: set tester_profile.",
  },
  {
    key: 'holdout_invalid',
    threshold: 0.2,
    minSamples: 5,
    advice:
      "The reviewer's holdout tests often fail to run against the code. Check test_command and test_paths, or try a stronger reviewer profile.",
  },
  {
    key: 'review_miss',
    threshold: 0.5,
    minSamples: 10,
    advice:
      'The reviewer rarely flags the files you end up fixing by hand. Retune its prompt with real misses, or drop the review step: it is not earning its cost.',
  },
  {
    key: 'cost_cap',
    threshold: 0.1,
    minSamples: 10,
    advice:
      'Runs hit max_cost_usd. Split intents or use a cheaper builder; raise the cap only if those runs were still converging.',
  },
  {
    key: 'stalled',
    threshold: 0.15,
    minSamples: 10,
    advice:
      "Builders retry into the same failure. Make that gate's output clearer, or route these intents to a stronger builder.",
  },
  {
    key: 'round_cap',
    threshold: 0.25,
    minSamples: 10,
    advice:
      'Runs exhaust their rounds. Route these intents to a stronger profile or make them smaller; if it persists on the strongest profile, add a planning step.',
  },
  {
    key: 'no_changes',
    threshold: 0.15,
    minSamples: 10,
    advice: 'Agents often change nothing: intents are ambiguous. Add a clarify/planning step.',
  },
  {
    key: 'timeout',
    threshold: 0.1,
    minSamples: 10,
    advice: 'Agents hit agent_timeout_sec. Split intents or raise the budget.',
  },
  {
    key: 'agent_error',
    threshold: 0.1,
    minSamples: 5,
    advice:
      'Agents crash without changing anything: a profile or provider problem, not an intent problem. Check the round logs under .jig/runs/<id>/.',
  },
  {
    key: 'first_failure',
    threshold: 0.5,
    minSamples: 10,
    advice:
      'One gate fails first in most runs. Put it in AGENTS.md as a must-run, or add an auto-fix step (e.g. a formatter) before the gates.',
  },
  {
    key: 'vacuous_checks',
    threshold: 0.2,
    minSamples: 5,
    advice:
      'Intent checks already pass on the base, so they prove nothing. Write checks that fail before the change.',
  },
  {
    key: 'no_checks',
    threshold: 0.5,
    minSamples: 10,
    advice: 'Most intents carry no checks; correctness rests on project gates alone.',
  },
  {
    key: 'hand_edit',
    threshold: 0.3,
    minSamples: 10,
    advice:
      'You hand-fix many merged PRs: the gates miss real problems. With the tester off, turn it on. With it on, the locked tests are too weak: add a mutation-score gate on changed lines (see hand_edit_tester_on in stats).',
  },
  {
    key: 'tester_error',
    threshold: 0.15,
    minSamples: 5,
    advice:
      'The tester often fails to produce runnable failing tests. Check test_command and test_paths, then try a stronger tester profile.',
  },
  {
    key: 'tests_unmet',
    threshold: 0.15,
    minSamples: 5,
    advice:
      'Builders often cannot pass the locked tests. Read those tests: if they are wrong or test internals, fix the tester; if they are right, use a stronger builder.',
  },
  {
    key: 'test_edits',
    threshold: 0.2,
    minSamples: 10,
    advice:
      'Runs often change tests that already existed, which can weaken them. Consider protecting the test paths and granting them per intent with ## Allow.',
  },
  {
    key: 'closed_unmerged',
    threshold: 0.2,
    minSamples: 10,
    advice:
      'Many PRs are thrown away. Compare their intents with merged ones to see what is unclear.',
  },
]

/** The most common gate name (first seen wins ties) with its count; null for no names. */
export function mostCommon(names: readonly string[]): { name: string; count: number } | null {
  const counts = new Map<string, number>()
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1)
  let best: { name: string; count: number } | null = null
  for (const [name, count] of counts) {
    if (best === null || count > best.count) best = { name, count }
  }
  return best
}

/**
 * Every rate in the window, by key. `firstFailures` holds the first failing round-1
 * gate name of each run that has one.
 */
function rateCounts(
  rows: readonly SignalRow[],
  firstFailures: readonly string[],
): Map<string, { hits: number; samples: number; subject?: string }> {
  const out = new Map<string, { hits: number; samples: number; subject?: string }>()
  for (const [key, rate] of Object.entries(RATES)) {
    const sampled = rows.filter(rate.samples)
    out.set(key, { hits: sampled.filter(rate.hit).length, samples: sampled.length })
  }
  const top = mostCommon(firstFailures)
  out.set('first_failure', {
    hits: top?.count ?? 0,
    samples: firstFailures.length,
    ...(top ? { subject: top.name } : {}),
  })
  return out
}

/** Evaluates every signal rule against the window. */
export function computeSignals(
  rows: readonly SignalRow[],
  firstFailures: readonly string[],
): Signal[] {
  const counts = rateCounts(rows, firstFailures)
  return RULES.map((rule) => {
    const c = counts.get(rule.key) ?? { hits: 0, samples: 0 }
    const value = c.samples === 0 ? null : c.hits / c.samples
    const enough = c.samples >= rule.minSamples
    const state = !enough ? 'wait' : value !== null && value > rule.threshold ? 'fire' : 'ok'
    return {
      key: rule.key,
      hits: c.hits,
      samples: c.samples,
      value,
      threshold: rule.threshold,
      minSamples: rule.minSamples,
      state,
      advice: rule.advice,
      ...(c.subject !== undefined ? { subject: c.subject } : {}),
    }
  })
}
