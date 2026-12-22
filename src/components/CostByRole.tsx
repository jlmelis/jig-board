import { useEffect, useState } from 'react'
import type { UsageResponse, UsageRole } from '../../shared/types'
import { getJson } from '../lib/api'
import { formatCost, formatNumber, formatShare } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; roles: UsageRole[] }

function Table({ roles }: { roles: UsageRole[] }) {
  const th = 'px-4 py-2 font-medium'
  const td = 'px-4 py-2 text-right tabular-nums'
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-raised">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            <th scope="col" className={th}>
              Role
            </th>
            <th scope="col" className={th}>
              Model
            </th>
            <th scope="col" className={`${th} text-right`}>
              Calls
            </th>
            <th scope="col" className={`${th} text-right`}>
              Runs
            </th>
            <th scope="col" className={`${th} text-right`}>
              Tokens in / out per call
            </th>
            <th scope="col" className={`${th} text-right`}>
              Total
            </th>
            <th scope="col" className={`${th} text-right`}>
              Per run
            </th>
            <th scope="col" className={`${th} text-right`}>
              Share
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {roles.map((r) => (
            <tr key={`${r.role}/${r.model ?? ''}`} className="hover:bg-surface">
              <td className="px-4 py-2 whitespace-nowrap">{r.role}</td>
              <td className="px-4 py-2 whitespace-nowrap">{r.model ?? '—'}</td>
              <td className={td}>{r.calls}</td>
              <td className={td}>{r.runs}</td>
              <td className={td}>
                {formatNumber(r.medianInputTokens)} / {formatNumber(r.medianOutputTokens)}
              </td>
              <td className={td}>{formatCost(r.totalCost)}</td>
              <td className={td}>{formatCost(r.medianCostPerRun)}</td>
              <td className="px-4 py-2">
                <div className="flex items-center justify-end gap-2">
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-16 overflow-hidden rounded-full bg-line"
                  >
                    {r.costShare !== null && (
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${Math.min(100, Math.max(0, r.costShare * 100))}%`,
                        }}
                      />
                    )}
                  </div>
                  <span className="w-14 text-right tabular-nums">{formatShare(r.costShare)}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Cost split by agent role over the last 30 finished runs. */
export default function CostByRole({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    const url = `/api/projects/${encodeURIComponent(projectId)}/usage?window=30`
    getJson<UsageResponse>(url, 'cost by role').then(
      (r) => {
        if (!cancelled) setState({ status: 'ready', roles: r.roles })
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
        aria-label="Loading cost by role"
        className="h-28 animate-pulse rounded-lg border border-line bg-raised"
      />
    )
  } else if (state.status === 'error') {
    body = (
      <p role="alert" className="text-sm text-bad">
        {state.message}
      </p>
    )
  } else if (state.roles.length === 0) {
    body = (
      <p className="text-sm text-muted">
        No cost by role yet: update jig, and new runs will record it
      </p>
    )
  } else {
    body = <Table roles={state.roles} />
  }
  return (
    <section aria-labelledby="cost-by-role-heading" className="mb-4">
      <h2 id="cost-by-role-heading" className="mb-2 text-sm font-medium">
        Cost by role
      </h2>
      {body}
    </section>
  )
}
