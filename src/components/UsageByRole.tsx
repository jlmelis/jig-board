import { useEffect, useState } from 'react'
import type { RoleUsage, UsageResponse } from '../../shared/types'
import { getJson } from '../lib/api'
import { formatCost, formatNumber, formatShare } from '../lib/format'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; roles: RoleUsage[] }

const th = 'px-4 py-2 font-medium whitespace-nowrap'
const td = 'px-4 py-2 whitespace-nowrap'

function Skeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading cost by role"
      className="h-32 animate-pulse rounded-lg border border-line bg-raised"
    />
  )
}

function Table({ roles }: { roles: RoleUsage[] }) {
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
              Tokens in / call
            </th>
            <th scope="col" className={`${th} text-right`}>
              Tokens out / call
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
          {roles.map((u) => {
            const shareWidth = Math.min(1, Math.max(0, u.costShare ?? 0)) * 100
            return (
              <tr key={`${u.role}\0${u.model ?? ''}`} className="hover:bg-surface">
                <td className={`${td} font-medium`}>{u.role}</td>
                <td className={`${td} text-muted`}>{u.model ?? '—'}</td>
                <td className={`${td} text-right tabular-nums`}>{u.calls}</td>
                <td className={`${td} text-right tabular-nums`}>{u.runs}</td>
                <td className={`${td} text-right tabular-nums`}>
                  {formatNumber(u.medianInputTokens)}
                </td>
                <td className={`${td} text-right tabular-nums`}>
                  {formatNumber(u.medianOutputTokens)}
                </td>
                <td className={`${td} text-right tabular-nums`}>{formatCost(u.totalCost)}</td>
                <td className={`${td} text-right tabular-nums`}>
                  {formatCost(u.medianCostPerRun)}
                </td>
                <td className={`${td} text-right tabular-nums`}>
                  <div className="flex items-center justify-end gap-2">
                    <span className="w-12 text-right">{formatShare(u.costShare)}</span>
                    <span aria-hidden="true" className="h-1 w-16 overflow-hidden rounded bg-line">
                      <span
                        className="block h-full bg-accent"
                        style={{ width: `${shareWidth}%` }}
                      />
                    </span>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Cost split by agent role over the last 30 finished runs. */
export default function UsageByRole({ projectId }: { projectId: string }) {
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
    body = <Skeleton />
  } else if (state.status === 'error') {
    body = (
      <p role="alert" className="text-sm text-bad">
        {state.message}
      </p>
    )
  } else if (state.roles.length === 0) {
    body = (
      <p className="rounded-lg border border-line bg-raised px-4 py-6 text-sm text-muted">
        No cost by role yet: update jig, and new runs will record it
      </p>
    )
  } else {
    body = <Table roles={state.roles} />
  }

  return (
    <section aria-labelledby="usage-heading" className="mb-4">
      <h2 id="usage-heading" className="mb-2 text-sm font-medium">
        Cost by role
      </h2>
      {body}
    </section>
  )
}
