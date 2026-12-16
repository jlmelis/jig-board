import { Link } from 'react-router'

export default function NotFound() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-1 text-sm text-muted">That address doesn't match anything here.</p>
      <Link
        to="/"
        className="mt-4 inline-block rounded text-sm text-accent underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Back to projects
      </Link>
    </>
  )
}
