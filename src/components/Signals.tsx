import { useEffect, useState } from 'react'
import type { Signal, SignalsResponse } from '../../shared/types'
import { getJson } from '../lib/api'
import { formatPercent } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; signals: Signal[] }

const ORDER = { fire: 0, ok: 1, wait: 2 } as const

/** Firing first, then ok, then waiting; stable within each state. */
function sortSignals(signals: readonly Signal[]): Signal[] {
  return [...signals].sort((a, b) => ORDER[a.state] - ORDER[b.state])
}

function label(s: Signal): string {
  const name = s.key.replaceAll('_', ' ')
  return s.subject ? `${name}: ${s.subject}` : name
}

function Row({ s }: { s: Signal }) {
  const tone = s.state === 'fire' ? 'text-bad' : s.state === 'ok' ? 'text-ok' : 'text-muted'
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="font-medium">{label(s)}</span>
        <span className={`whitespace-nowrap tabular-nums ${tone}`}>
          {s.state === 'wait' ? (
            <span title={`Needs ${s.minSamples} samples`}>
              {s.samples}/{s.minSamples}
            </span>
          ) : (
            <>
              {s.state === 'fire' ? 'Firing' : 'OK'} · {formatPercent(s.value)}
              <span className="text-muted">
                {' '}
                ({s.hits}/{s.samples}, limit {formatPercent(s.threshold)})
              </span>
            </>
          )}
        </span>
      </div>
      {s.state === 'fire' && <p className="mt-1 text-sm text-muted">{s.advice}</p>}
    </li>
  )
}

/** Signals over the last 30 finished runs: firing first, then ok, then waiting. */
export default function Signals({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    const url = `/api/projects/${encodeURIComponent(projectId)}/signals?window=30`
    getJson<SignalsResponse>(url, 'signals').then(
      (r) => {
        if (!cancelled) setState({ status: 'ready', signals: sortSignals(r.signals) })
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

  let body
  if (state.status === 'loading') {
    body = (
      <div
        aria-busy="true"
        aria-label="Loading signals"
        className="h-28 animate-pulse rounded-lg border border-line bg-raised"
      />
    )
  } else if (state.status === 'error') {
    body = (
      <p role="alert" className="text-sm text-bad">
        {state.message}
      </p>
    )
  } else if (state.signals.length === 0) {
    body = <p className="text-sm text-muted">No signals to show yet.</p>
  } else {
    body = (
      <ul className="divide-y divide-line rounded-lg border border-line bg-raised">
        {state.signals.map((s) => (
          <Row key={s.key} s={s} />
        ))}
      </ul>
    )
  }
  return (
    <section aria-labelledby="signals-heading" className="mb-4">
      <h2 id="signals-heading" className="mb-2 text-sm font-medium">
        Signals
      </h2>
      {body}
    </section>
  )
}
