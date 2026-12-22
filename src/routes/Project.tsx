import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import type { Run, RunsResponse } from '../../shared/types'
import { getJson } from '../lib/api'
import ProfileSummary from '../components/ProfileSummary'
import CostChart from '../components/CostChart'
import Signals from '../components/Signals'
import UsageByRole from '../components/UsageByRole'
import RunFilters from '../components/RunFilters'
import { applyFilters, parseFilters, withFilters } from '../lib/run-filters'
import OutcomeBadge from '../components/OutcomeBadge'
import { formatCost, formatExact, formatRelative } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; name: string; runs: Run[] }

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

function Skeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading runs"
      className="animate-pulse space-y-px overflow-hidden rounded-lg border border-line bg-raised"
    >
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-6 px-4 py-3">
          <div className="h-4 w-8 rounded bg-line" />
          <div className="h-4 w-64 max-w-full rounded bg-line" />
          <div className="ml-auto h-4 w-16 rounded bg-line" />
        </div>
      ))}
    </div>
  )
}

function RunsTable({ projectId, runs }: { projectId: string; runs: Run[] }) {
  const base = `/p/${encodeURIComponent(projectId)}/runs`
  const th = 'px-4 py-2 font-medium'
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-raised">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            <th scope="col" className={`${th} text-right`}>
              Run
            </th>
            <th scope="col" className={th}>
              Title
            </th>
            <th scope="col" className={th}>
              Outcome
            </th>
            <th scope="col" className={`${th} text-right`}>
              Rounds
            </th>
            <th scope="col" className={th}>
              Builder
            </th>
            <th scope="col" className={`${th} text-right`}>
              Cost
            </th>
            <th scope="col" className={`${th} text-right`}>
              build
            </th>
            <th scope="col" className={`${th} text-right`}>
              fix
            </th>
            <th scope="col" className={`${th} text-right`}>
              holdout
            </th>
            <th scope="col" className={`${th} text-right`}>
              review
            </th>
            <th scope="col" className={th}>
              Started
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {runs.map((r) => (
            <tr key={r.id} className="hover:bg-surface">
              <td className="px-4 py-2 text-right tabular-nums">#{r.id}</td>
              <td className="px-4 py-2">
                <Link to={`${base}/${r.id}`} className={`font-medium hover:underline ${focusRing}`}>
                  {r.title}
                </Link>
              </td>
              <td className="px-4 py-2 whitespace-nowrap">
                <OutcomeBadge outcome={r.outcome} />
              </td>
              <td className="px-4 py-2 text-right tabular-nums">{r.rounds}</td>
              <td className="px-4 py-2 whitespace-nowrap">{r.profile}</td>
              <td className="px-4 py-2 text-right tabular-nums">{formatCost(r.costUsd)}</td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatCost(r.roleCosts?.build ?? null)}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatCost(r.roleCosts?.fix ?? null)}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatCost(r.roleCosts?.holdout ?? null)}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatCost(r.roleCosts?.review ?? null)}
              </td>
              <td className="px-4 py-2 whitespace-nowrap text-muted">
                <time dateTime={r.startedAt ?? undefined} title={formatExact(r.startedAt)}>
                  {formatRelative(r.startedAt)}
                </time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Project() {
  const { id = '' } = useParams()
  return <ProjectView key={id} id={id} />
}

function ProjectView({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [params, setParams] = useSearchParams()
  const filters = parseFilters(params)

  useEffect(() => {
    let cancelled = false
    getJson<RunsResponse>(`/api/projects/${encodeURIComponent(id)}/runs`, 'runs').then(
      (r) => {
        if (!cancelled) setState({ status: 'ready', name: r.project.name, runs: r.runs })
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
  }, [id])

  const visible = state.status === 'ready' ? applyFilters(state.runs, filters) : []

  return (
    <>
      <Link to="/" className={`text-sm text-accent ${focusRing}`}>
        ← Projects
      </Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">
        {state.status === 'ready' ? state.name : 'Project'}
      </h1>
      <div className="mt-4">
        {state.status === 'loading' && <Skeleton />}
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-bad">
            {state.message}
          </p>
        )}
        {state.status === 'ready' && (
          <>
            <div className="mb-4">
              <ProfileSummary projectId={id} />
            </div>
            <UsageByRole projectId={id} />
          </>
        )}
        {state.status === 'ready' && <CostChart projectId={id} />}
        {state.status === 'ready' && <Signals projectId={id} />}
        {state.status === 'ready' &&
          (state.runs.length === 0 ? (
            <div className="rounded-lg border border-line bg-raised px-4 py-6 text-sm">
              <p className="font-medium">No runs yet</p>
              <p className="mt-1 text-muted">Runs appear here once jig has run in this project.</p>
            </div>
          ) : (
            <>
              <RunFilters
                filters={filters}
                profiles={state.runs.map((r) => r.profile)}
                outcomes={state.runs.map((r) => r.outcome)}
                shown={visible.length}
                total={state.runs.length}
                onChange={(f) => {
                  // Typing in the search box edits one history entry instead of pushing one per key.
                  const onlyQ =
                    f.profiles.join() === filters.profiles.join() &&
                    f.outcomes.join() === filters.outcomes.join()
                  setParams((p) => withFilters(p, f), { replace: onlyQ })
                }}
              />
              {visible.length === 0 ? (
                <p className="rounded-lg border border-line bg-raised px-4 py-6 text-sm text-muted">
                  No runs match these filters. Clear them to see all runs.
                </p>
              ) : (
                <RunsTable projectId={id} runs={visible} />
              )}
            </>
          ))}
      </div>
    </>
  )
}
