import { useEffect, useState } from 'react'
import type { QualityRate, QualityResponse } from '../../shared/types'
import { getJson } from '../lib/api'
import { formatPercent } from '../lib/format'

const MIN_SAMPLES = 10

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: QualityResponse }

function Row({ label, rate, noun }: { label: string; rate: QualityRate; noun: string }) {
  const waiting = rate.samples < MIN_SAMPLES
  return (
    <li className="flex items-baseline justify-between gap-4 px-4 py-3 text-sm">
      <span className="font-medium">{label}</span>
      <span className="text-right tabular-nums">
        {waiting ? (
          <>
            <span>—</span>
            <span className="text-muted">
              {' '}
              waiting for data ({rate.samples}/{MIN_SAMPLES})
            </span>
          </>
        ) : (
          <>
            <span>{formatPercent(rate.value)}</span>
            <span className="text-muted">
              {' '}
              of {rate.samples} {noun}
            </span>
          </>
        )}
      </span>
    </li>
  )
}

/** Hand-edit and review rates over the last 30 finished runs. */
export default function Quality({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    const url = `/api/projects/${encodeURIComponent(projectId)}/quality?window=30`
    getJson<QualityResponse>(url, 'quality').then(
      (data) => {
        if (!cancelled) setState({ status: 'ready', data })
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
        aria-label="Loading quality"
        className="h-28 animate-pulse rounded-lg border border-line bg-raised"
      />
    )
  } else if (state.status === 'error') {
    body = (
      <p role="alert" className="text-sm text-bad">
        {state.message}
      </p>
    )
  } else {
    const { handEdit, reviewHit, reviewFix } = state.data
    const empty = handEdit.all.samples === 0 && reviewHit.samples === 0 && reviewFix.samples === 0
    body = empty ? (
      <p className="text-sm text-muted">
        No quality data yet. It appears once runs are merged or reviewed.
      </p>
    ) : (
      <ul className="divide-y divide-line rounded-lg border border-line bg-raised">
        <Row label="Hand edits" rate={handEdit.all} noun="merged runs" />
        <Row
          label="Hand edits, reviewer on"
          rate={handEdit.reviewerOn}
          noun="merged runs with a reviewer"
        />
        <Row
          label="Hand edits, reviewer off"
          rate={handEdit.reviewerOff}
          noun="merged runs without a reviewer"
        />
        <Row label="Review hits" rate={reviewHit} noun="reviewed runs" />
        <Row label="Review fixes" rate={reviewFix} noun="runs with review fixes" />
      </ul>
    )
  }
  return (
    <section aria-labelledby="quality-heading" className="mb-4">
      <h2 id="quality-heading" className="mb-2 text-sm font-medium">
        Quality
      </h2>
      {body}
    </section>
  )
}
