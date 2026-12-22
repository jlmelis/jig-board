import { expect, it } from 'vitest'
import type { Run } from '../../shared/types'
import { applyFilters, hasFilters, parseFilters, toggle, withFilters } from './run-filters'

const run = (id: number, title: string, profile: string, outcome: string | null): Run => ({
  id,
  title,
  outcome,
  rounds: 1,
  profile,
  reviewerProfile: null,
  costUsd: null,
  roleCosts: { build: null, fix: null, holdout: null, review: null },
  startedAt: null,
  finishedAt: null,
  prUrl: null,
  prState: null,
})
const runs = [
  run(1, 'Add Widgets', 'a', 'published'),
  run(2, 'Fix bug', 'b', 'timeout'),
  run(3, 'Widget polish', 'b', null),
]

it('parses and writes the URL', () => {
  const f = parseFilters(new URLSearchParams('profile=a,b&outcome=published&q=text'))
  expect(f).toEqual({ profiles: ['a', 'b'], outcomes: ['published'], q: 'text' })
  expect(withFilters(new URLSearchParams('x=1'), f).toString()).toBe(
    'x=1&profile=a%2Cb&outcome=published&q=text',
  )
  const empty = { profiles: [], outcomes: [], q: '' }
  expect(withFilters(new URLSearchParams('profile=a&q=z'), empty).toString()).toBe('')
  expect(hasFilters(empty)).toBe(false)
  expect(hasFilters(f)).toBe(true)
})

it('filters by profile, outcome and title text together', () => {
  const ids = (f: Partial<ReturnType<typeof parseFilters>>) =>
    applyFilters(runs, { profiles: [], outcomes: [], q: '', ...f }).map((r) => r.id)
  expect(ids({})).toEqual([1, 2, 3])
  expect(ids({ profiles: ['a', 'b'] })).toEqual([1, 2, 3])
  expect(ids({ profiles: ['b'] })).toEqual([2, 3])
  expect(ids({ outcomes: ['published', 'timeout'] })).toEqual([1, 2])
  expect(ids({ outcomes: ['in_progress'] })).toEqual([3])
  expect(ids({ q: 'WIDGET' })).toEqual([1, 3])
  expect(ids({ q: 'widget', profiles: ['b'] })).toEqual([3])
})

it('toggles values', () => {
  expect(toggle(['a'], 'b')).toEqual(['a', 'b'])
  expect(toggle(['a', 'b'], 'a')).toEqual(['b'])
})

it('treats a whitespace-only search as no filter', () => {
  const f = { profiles: [], outcomes: [], q: ' ' }
  expect(hasFilters(f)).toBe(false)
  expect(withFilters(new URLSearchParams(), f).toString()).toBe('')
})
