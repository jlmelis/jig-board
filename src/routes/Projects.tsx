import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Project, ProjectsResponse } from '../../shared/types'
import { formatExact, formatRelative } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: ProjectsResponse }

async function loadProjects(): Promise<ProjectsResponse> {
  let res: Response
  try {
    res = await fetch('/api/projects')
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
    throw new Error(`Could not load projects (${detail}). Reload to try again.`)
  }
  return (await res.json()) as ProjectsResponse
}

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

function ProjectRow({ project }: { project: Project }) {
  return (
    <li>
      <Link
        to={`/p/${encodeURIComponent(project.id)}`}
        className={`flex flex-col gap-1 px-4 py-3 hover:bg-surface sm:flex-row sm:items-center sm:justify-between sm:gap-6 ${focusRing}`}
      >
        <span className="min-w-0 sm:flex-1">
          <span className="block font-medium">{project.name}</span>
          <span className="block truncate text-sm text-muted" title={project.path}>
            {project.path}
          </span>
        </span>
        {project.error ? (
          <span className="text-sm text-bad sm:max-w-xs">{project.error}</span>
        ) : (
          <span className="flex shrink-0 gap-4 text-sm text-muted tabular-nums">
            <span>
              {project.runs} {project.runs === 1 ? 'run' : 'runs'}
            </span>
            <time dateTime={project.lastRunAt ?? undefined} title={formatExact(project.lastRunAt)}>
              {formatRelative(project.lastRunAt)}
            </time>
          </span>
        )}
      </Link>
    </li>
  )
}

function Skeleton() {
  return (
    <ul
      aria-busy="true"
      aria-label="Loading projects"
      className="divide-y divide-line rounded-lg border border-line bg-raised"
    >
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex animate-pulse items-center justify-between gap-6 px-4 py-3">
          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-line" />
            <div className="h-3 w-56 max-w-full rounded bg-line" />
          </div>
          <div className="h-4 w-24 rounded bg-line" />
        </li>
      ))}
    </ul>
  )
}

function Empty({ roots }: { roots: string[] }) {
  return (
    <div className="rounded-lg border border-line bg-raised px-4 py-6 text-sm">
      <p className="font-medium">No jig projects found</p>
      <p className="mt-1 text-muted">
        {roots.length > 0 ? 'Scanned these folders:' : 'No folders were scanned.'}
      </p>
      {roots.length > 0 && (
        <ul className="mt-2 space-y-1 font-mono text-muted">
          {roots.map((r) => (
            <li key={r} className="break-all">
              {r}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-muted">
        A project shows up once it has a <code className="font-mono">.jig/jig.db</code>. To scan
        other folders, restart jig-board with them:
      </p>
      <pre className="mt-2 overflow-x-auto rounded bg-surface px-3 py-2 font-mono">
        npm run dev:api -- ~/code ~/work
      </pre>
      <p className="mt-3 text-muted">
        Or set them once in a <code className="font-mono">.env</code> file next to{' '}
        <code className="font-mono">package.json</code> (copy{' '}
        <code className="font-mono">.env.example</code>):
      </p>
      <pre className="mt-2 overflow-x-auto rounded bg-surface px-3 py-2 font-mono">
        JIG_BOARD_ROOTS=~/code:~/work
      </pre>
    </div>
  )
}

export default function Projects() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    loadProjects().then(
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
  }, [])

  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Projects</h1>
      <div className="mt-4">
        {state.status === 'loading' && <Skeleton />}
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-bad">
            {state.message}
          </p>
        )}
        {state.status === 'ready' &&
          (state.data.projects.length === 0 ? (
            <Empty roots={state.data.roots} />
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line bg-raised">
              {state.data.projects.map((p) => (
                <ProjectRow key={p.id} project={p} />
              ))}
            </ul>
          ))}
      </div>
    </>
  )
}
