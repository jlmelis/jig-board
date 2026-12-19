import { useEffect, useState } from 'react'
import type { CostsResponse } from '../../shared/types'
import { getJson } from '../lib/api'
import { costByDay, niceMax, type DayCost } from '../lib/cost-by-day'
import { formatCost } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; days: DayCost[] }

const H = 128

function Chart({ days }: { days: DayCost[] }) {
  const [active, setActive] = useState<number | null>(null)
  const top = niceMax(Math.max(...days.map((d) => d.usd)))
  const shown = active === null ? null : days[active]
  const slot = 100 / days.length
  const label = 'text-xs text-muted tabular-nums'
  return (
    <div>
      <p className="h-5 text-sm tabular-nums" aria-live="polite">
        {shown ? (
          <>
            <span className="text-muted">{shown.label}</span>{' '}
            <span className="font-medium">{formatCost(shown.usd)}</span>
          </>
        ) : (
          <span className="text-muted">Hover or focus a bar for details</span>
        )}
      </p>
      <div className="mt-1 flex gap-2">
        <div
          aria-hidden="true"
          className={`flex flex-col justify-between text-right ${label}`}
          style={{ height: H }}
        >
          <span>{formatCost(top)}</span>
          <span>{formatCost(0)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <svg
            viewBox={`0 0 100 ${H}`}
            preserveAspectRatio="none"
            role="group"
            aria-label="Agent cost per day, last 30 days"
            className="block w-full overflow-visible"
            style={{ height: H }}
          >
            {[0, H].map((y) => (
              <line
                key={y}
                x1={0}
                x2={100}
                y1={y}
                y2={y}
                vectorEffect="non-scaling-stroke"
                className="stroke-line"
              />
            ))}
            {days.map((d, i) => {
              const h = Math.max(0, (d.usd / top) * H)
              const x = i * slot
              return (
                <g
                  key={d.date}
                  tabIndex={0}
                  role="img"
                  aria-label={`${d.label}: ${formatCost(d.usd)}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="cursor-default outline-none [&:focus-visible>rect:first-child]:stroke-accent"
                >
                  <rect
                    x={x}
                    y={0}
                    width={slot}
                    height={H}
                    vectorEffect="non-scaling-stroke"
                    className="fill-transparent"
                  />
                  <rect
                    x={x + slot * 0.15}
                    y={H - h}
                    width={slot * 0.7}
                    height={h}
                    className={`motion-safe:transition-colors ${active === i ? 'fill-fg' : 'fill-accent'}`}
                  />
                </g>
              )
            })}
          </svg>
          <div className={`mt-1 flex justify-between ${label}`} aria-hidden="true">
            <span>{days[0]?.label}</span>
            <span>{days[days.length - 1]?.label}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Agent cost per local day over the last 30 days; renders nothing when no run has a cost. */
export default function CostChart({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    getJson<CostsResponse>(`/api/projects/${encodeURIComponent(projectId)}/costs`, 'costs').then(
      (r) => {
        if (!cancelled) setState({ status: 'ready', days: costByDay(r.runs) })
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
      <div
        aria-busy="true"
        aria-label="Loading cost chart"
        className="mb-4 h-48 animate-pulse rounded-lg border border-line bg-raised"
      />
    )
  }
  if (state.status === 'error') {
    return (
      <p role="alert" className="mb-4 text-sm text-bad">
        {state.message}
      </p>
    )
  }
  if (state.days.length === 0) return null
  return (
    <section className="mb-4 rounded-lg border border-line bg-raised p-4">
      <h2 className="text-sm font-medium">Cost per day</h2>
      <Chart days={state.days} />
    </section>
  )
}
