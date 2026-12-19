import { describe, expect, it } from 'vitest'
import { outcomeLabel, outcomeTone } from './outcome'

describe('outcomeTone', () => {
  it.each([
    ['published', 'ok'],
    ['committed', 'ok'],
    ['gate_cap', 'warn'],
    ['stalled', 'warn'],
    ['cost_cap', 'warn'],
    ['tests_unmet', 'warn'],
    ['holdout_failed', 'warn'],
    ['no_changes', 'warn'],
    ['agent_error', 'bad'],
    ['timeout', 'bad'],
    ['tester_error', 'bad'],
    ['publish_error', 'bad'],
    ['merged', 'neutral'],
    ['toString', 'neutral'],
    [null, 'neutral'],
  ] as const)('%s -> %s', (o, t) => {
    expect(outcomeTone(o)).toBe(t)
  })
})

describe('outcomeLabel', () => {
  it('replaces underscores and names null', () => {
    expect(outcomeLabel('holdout_failed')).toBe('holdout failed')
    expect(outcomeLabel(null)).toBe('in progress')
  })
})
