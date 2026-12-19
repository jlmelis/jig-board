import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { ProjectsResponse, Run, RunsResponse } from '../../shared/types'
import { formatCost, formatExact, formatRelative } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; name: string | null; runs: Run[] }

async function getJson<T>(url: string, what: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new Error('Could not reach the jig-board API. Check that it is running, then reload.')
  }
  if (!res.ok) {
    let detail = `status ${res.status}`
    try {
      const body: unknown = await res.json()
      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
        detail = body.error
      }
    } catch {
      // Keep the status text.
    }
    throw new Error(`Could not load ${what} (${detail}). Reload to try again.`)
  }
  return (await res.json()) as T
}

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
              <td className="px-4 py-2 whitespace-nowrap">{r.outcome ?? 'in progress'}</td>
              <td className="px-4 py-2 text-right tabular-nums">{r.rounds}</td>
              <td className="px-4 py-2 whitespace-nowrap">{r.profile}</td>
              <td className="px-4 py-2 text-right tabular-nums">{formatCost(r.costUsd)}</td>
              <td className="px-4 py-2 whitespace-nowrap text-muted">
                <time dateTime={r.startedAt} title={formatExact(r.startedAt)}>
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

  useEffect(() => {
    let cancelled = false
    const runs = getJson<RunsResponse>(`/api/projects/${encodeURIComponent(id)}/runs`, 'runs')
    const name = getJson<ProjectsResponse>('/api/projects', 'projects').then(
      (d) => d.projects.find((p) => p.id === id)?.name ?? null,
      () => null,
    )
    Promise.all([runs, name]).then(
      ([r, n]) => {
        if (!cancelled) setState({ status: 'ready', name: n, runs: r.runs })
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

  return (
    <>
      <Link to="/" className={`text-sm text-accent ${focusRing}`}>
        ← Projects
      </Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">
        {state.status === 'ready' ? (state.name ?? 'Project') : 'Project'}
      </h1>
      <div className="mt-4">
        {state.status === 'loading' && <Skeleton />}
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-bad">
            {state.message}
          </p>
        )}
        {state.status === 'ready' &&
          (state.runs.length === 0 ? (
            <div className="rounded-lg border border-line bg-raised px-4 py-6 text-sm">
              <p className="font-medium">No runs yet</p>
              <p className="mt-1 text-muted">Runs appear here once jig has run in this project.</p>
            </div>
          ) : (
            <RunsTable projectId={id} runs={state.runs} />
          ))}
      </div>
    </>
  )
}
