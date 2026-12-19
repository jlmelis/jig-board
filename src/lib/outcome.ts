export type OutcomeTone = 'ok' | 'warn' | 'bad' | 'neutral'

const TONES: Record<string, OutcomeTone> = {
  published: 'ok',
  committed: 'ok',
  gate_cap: 'warn',
  stalled: 'warn',
  cost_cap: 'warn',
  tests_unmet: 'warn',
  holdout_failed: 'warn',
  no_changes: 'warn',
  agent_error: 'bad',
  timeout: 'bad',
  tester_error: 'bad',
  publish_error: 'bad',
}

export function outcomeTone(outcome: string | null): OutcomeTone {
  if (outcome === null || !Object.hasOwn(TONES, outcome)) return 'neutral'
  return TONES[outcome] ?? 'neutral'
}

export function outcomeLabel(outcome: string | null): string {
  return outcome === null ? 'in progress' : outcome.replaceAll('_', ' ')
}
