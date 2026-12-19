import { Link, useParams } from 'react-router'

export default function RunDetail() {
  const { id = '', runId = '' } = useParams()
  return (
    <>
      <Link
        to={`/p/${encodeURIComponent(id)}`}
        className="text-sm text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        ← Runs
      </Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight tabular-nums">Run #{runId}</h1>
      <p className="mt-2 text-sm text-muted">Run details are coming soon.</p>
    </>
  )
}
