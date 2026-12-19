import type { Run } from '../../shared/types'

export type RunFilters = { profiles: string[]; outcomes: string[]; q: string }

/** URL value standing for a run with no outcome yet. */
export const IN_PROGRESS = 'in_progress'

// Lists are comma-separated in the URL, so profile and outcome names are assumed to have no commas.
const list = (v: string | null) => (v ?? '').split(',').filter((s) => s !== '')

export function parseFilters(params: URLSearchParams): RunFilters {
  return {
    profiles: list(params.get('profile')),
    outcomes: list(params.get('outcome')),
    q: params.get('q') ?? '',
  }
}

/** Returns new params with the filter keys replaced; other params are kept. */
export function withFilters(params: URLSearchParams, f: RunFilters): URLSearchParams {
  const next = new URLSearchParams(params)
  const set = (key: string, value: string) => (value ? next.set(key, value) : next.delete(key))
  set('profile', f.profiles.join(','))
  set('outcome', f.outcomes.join(','))
  set('q', f.q.trim() === '' ? '' : f.q)
  return next
}

export const hasFilters = (f: RunFilters) =>
  f.profiles.length > 0 || f.outcomes.length > 0 || f.q.trim() !== ''

export function applyFilters(runs: Run[], f: RunFilters): Run[] {
  const q = f.q.trim().toLowerCase()
  return runs.filter(
    (r) =>
      (f.profiles.length === 0 || f.profiles.includes(r.profile)) &&
      (f.outcomes.length === 0 || f.outcomes.includes(r.outcome ?? IN_PROGRESS)) &&
      (q === '' || r.title.toLowerCase().includes(q)),
  )
}

export function toggle(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value]
}
