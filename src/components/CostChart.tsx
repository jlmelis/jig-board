import { useEffect, useState } from 'react'
import type { CostsResponse } from '../../shared/types'
import { getJson } from '../lib/api'
import { costByDay, type DayCost } from '../lib/cost-by-day'
import { formatCost } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; days: DayCost[] }

const W = 600
const H = 160
const LEFT = 44
const BOTTOM = 20
const TOP = 8

function Chart({ days }: { days: DayCost[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...days.map((d) => d.usd))
  const plotH = H - TOP - BOTTOM
  const slot = (W - LEFT) / days.length
  const shown = active === null ? null : days[active]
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
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label="Agent cost per day, last 30 days"
        className="w-full"
      >
        {[0, 1].map((f) => {
          const y = TOP + plotH * (1 - f)
          return (
            <g key={f}>
              <line x1={LEFT} x2={W} y1={y} y2={y} className="stroke-line" />
              <text
                x={LEFT - 6}
                y={y + 4}
                textAnchor="end"
                className="fill-muted text-[10px] tabular-nums"
              >
                {formatCost(max * f)}
              </text>
            </g>
          )
        })}
        {days.map((d, i) => {
          const h = (d.usd / max) * plotH
          const x = LEFT + i * slot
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
              <rect x={x} y={TOP} width={slot} height={plotH} className="fill-transparent" />
              <rect
                x={x + slot * 0.15}
                y={TOP + plotH - h}
                width={slot * 0.7}
                height={h}
                rx={2}
                className={`cost-bar ${active === i ? 'fill-fg' : 'fill-accent'}`}
              />
            </g>
          )
        })}
        {[0, days.length - 1].map((i) => (
          <text
            key={i}
            x={LEFT + i * slot + (i === 0 ? 0 : slot)}
            y={H - 4}
            textAnchor={i === 0 ? 'start' : 'end'}
            className="fill-muted text-[10px]"
          >
            {days[i]?.label}
          </text>
        ))}
      </svg>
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
