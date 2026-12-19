import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Finding, RunDetailResponse } from '../../shared/types'
import OutcomeBadge from '../components/OutcomeBadge'
import { getJson } from '../lib/api'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: RunDetailResponse }

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const SEVERITY_ORDER = ['high', 'medium', 'low']

/** Groups findings by severity, high first; unknown severities go last. */
function groupFindings(findings: Finding[]): [string, Finding[]][] {
  const groups = new Map<string, Finding[]>()
  for (const f of findings) groups.set(f.severity, [...(groups.get(f.severity) ?? []), f])
  const rank = (s: string) => {
    const i = SEVERITY_ORDER.indexOf(s.toLowerCase())
    return i === -1 ? SEVERITY_ORDER.length : i
  }
  return [...groups].sort((a, b) => rank(a[0]) - rank(b[0]))
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading run" className="mt-4 animate-pulse space-y-3">
      <div className="h-6 w-64 max-w-full rounded bg-line" />
      <div className="h-24 rounded-lg bg-line" />
      <div className="h-32 rounded-lg bg-line" />
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-sm font-medium text-muted">{title}</h2>
      {children}
    </section>
  )
}

function Detail({ data }: { data: RunDetailResponse }) {
  const { run, rounds, holdout, findings, intent } = data
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold tracking-tight">{run.title}</h1>
        <OutcomeBadge outcome={run.outcome} />
        {run.prUrl !== null && (
          <a href={run.prUrl} className={`text-sm text-accent hover:underline ${focusRing}`}>
            Pull request
          </a>
        )}
      </div>
      <Section title="Intent">
        <p className="rounded-lg border border-line bg-raised p-4 text-sm whitespace-pre-wrap">
          {intent}
        </p>
      </Section>
      <Section title="Rounds">
        {rounds.length === 0 ? (
          <p className="text-sm text-muted">No rounds recorded.</p>
        ) : (
          <ol className="space-y-3">
            {rounds.map((r) => (
              <li key={r.round} className="rounded-lg border border-line bg-raised p-4 text-sm">
                <p className="font-medium tabular-nums">
                  Round {r.round}
                  <span className="ml-2 font-normal text-muted">
                    agent {Math.round(r.agentSec)}s{r.timedOut ? ', timed out' : ''}, exit{' '}
                    {r.agentRc}
                  </span>
                </p>
                {r.gates.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {r.gates.map((g) => (
                      <li
                        key={g.name}
                        data-passed={g.passed}
                        className={`rounded-full border px-2 py-0.5 text-xs ${g.passed ? 'border-ok text-ok' : 'border-bad text-bad'}`}
                      >
                        {g.name}: {g.passed ? 'pass' : 'fail'}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
      </Section>
      <Section title="Holdout">
        {holdout === null ? (
          <p className="text-sm text-muted">No reviewer ran.</p>
        ) : (
          <p className="text-sm tabular-nums">
            {holdout.tests} tests, {holdout.failures} failures, {holdout.errors} errors
            {holdout.retried ? ', retried' : ''}
          </p>
        )}
      </Section>
      <Section title="Findings">
        {findings.length === 0 ? (
          <p className="text-sm text-muted">No review findings.</p>
        ) : (
          groupFindings(findings).map(([severity, items]) => (
            <div key={severity} className="mb-3">
              <h3 className="text-sm font-medium capitalize">{severity}</h3>
              <ul className="mt-1 space-y-1 text-sm">
                {items.map((f, i) => (
                  <li key={i}>
                    <code className="tabular-nums">
                      {f.file}
                      {f.line === null ? '' : `:${f.line}`}
                    </code>{' '}
                    <span className="text-muted">{f.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </Section>
    </>
  )
}

export default function RunDetail() {
  const { id = '', runId = '' } = useParams()
  return <RunDetailView key={`${id}/${runId}`} id={id} runId={runId} />
}

function RunDetailView({ id, runId }: { id: string; runId: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    const url = `/api/projects/${encodeURIComponent(id)}/runs/${encodeURIComponent(runId)}`
    getJson<RunDetailResponse>(url, 'this run').then(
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
  }, [id, runId])

  return (
    <>
      <Link to={`/p/${encodeURIComponent(id)}`} className={`text-sm text-accent ${focusRing}`}>
        ← Runs
      </Link>
      {state.status === 'loading' && <Skeleton />}
      {state.status === 'error' && (
        <p role="alert" className="mt-4 text-sm text-bad">
          {state.message}
        </p>
      )}
      {state.status === 'ready' && <Detail data={state.data} />}
    </>
  )
}
