/**
 * Fetches JSON from the API. Failures become Errors with a message the user can act on;
 * the "reload" hint is left out for 4xx responses (where reloading cannot help) and 503 (whose message says it).
 */
export async function getJson<T>(url: string, what: string): Promise<T> {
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
    const hint = res.status >= 500 && res.status !== 503 ? ' Reload to try again.' : ''
    throw new Error(`Could not load ${what} (${detail}).${hint}`)
  }
  return (await res.json()) as T
}
