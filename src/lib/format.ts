const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
]

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'always' })

/** "3 hours ago" for an ISO time; `—` when missing or invalid. */
export function formatRelative(iso: string | null, now: number = Date.now()): string {
  if (iso === null) return '—'
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return '—'
  const seconds = Math.round((then - now) / 1000)
  if (Math.abs(seconds) < 60) return 'just now'
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.trunc(seconds / size), unit)
  }
  return 'just now'
}

/** Exact local time for hover text; empty when missing or invalid. */
export function formatExact(iso: string | null): string {
  if (iso === null) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

/** Dollars with two decimals; `—` when unknown. */
export function formatCost(usd: number | null): string {
  return usd === null ? '—' : '$' + usd.toFixed(2)
}

/** Whole percent from a 0–1 rate; `—` when unknown. */
export function formatPercent(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`
}

/** A number with at most one decimal; `—` when unknown. */
export function formatNumber(n: number | null): string {
  return n === null ? '—' : String(Math.round(n * 10) / 10)
}

/** A share as a percent with one decimal, as `jig stats` shows it; `—` when unknown. */
export function formatShare(share: number | null): string {
  return share === null ? '—' : `${(share * 100).toFixed(1)}%`
}
