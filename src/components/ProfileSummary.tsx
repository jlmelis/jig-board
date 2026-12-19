import { useEffect, useState } from 'react'
import type { ProfileSummary as Summary, SummaryResponse } from '../../shared/types'
import { getJson } from '../lib/api'
import { formatCost, formatNumber, formatPercent } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; profiles: Summary[] }

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

function Card({ p }: { p: Summary }) {
  return (
    <li className="min-w-56 flex-1 rounded-lg border border-line bg-raised p-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="truncate text-sm font-medium">{p.profile}</h2>
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {p.runs} {p.runs === 1 ? 'run' : 'runs'}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
        <Stat label="Green" value={formatPercent(p.greenRate)} />
        <Stat label="First pass" value={formatPercent(p.firstPassRate)} />
        <Stat label="Rounds" value={formatNumber(p.medianRounds)} />
        <Stat label="Minutes" value={formatNumber(p.medianMinutes)} />
        <Stat label="$ / green" value={formatCost(p.costPerGreen)} />
      </dl>
    </li>
  )
}

/** Compact per-builder-profile cards over the last 30 finished runs. */
export default function ProfileSummary({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    const url = `/api/projects/${encodeURIComponent(projectId)}/summary?window=30`
    getJson<SummaryResponse>(url, 'the profile summary').then(
      (r) => {
        if (!cancelled) setState({ status: 'ready', profiles: r.profiles })
      },
      (e: unknown) => {
        if (!cancelled) {
          setState({ status: 'error', message: e instanceof Error ? e.message : String(e) })
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [projectId])

  if (state.status === 'loading') {
    return (
      <div aria-busy="true" aria-label="Loading summary" className="flex animate-pulse gap-3">
        <div className="h-28 min-w-56 flex-1 rounded-lg border border-line bg-raised" />
        <div className="hidden h-28 min-w-56 flex-1 rounded-lg border border-line bg-raised sm:block" />
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <p role="alert" className="text-sm text-bad">
        {state.message}
      </p>
    )
  }
  if (state.profiles.length === 0) {
    return (
      <p className="text-sm text-muted">
        No finished runs yet, so there is no per-profile summary to show.
      </p>
    )
  }
  return (
    <section aria-label="Summary of the last 30 finished runs, by builder profile">
      <ul className="flex flex-wrap gap-3">
        {state.profiles.map((p) => (
          <Card key={p.profile} p={p} />
        ))}
      </ul>
    </section>
  )
}
