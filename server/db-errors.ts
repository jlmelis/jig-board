export interface ApiFailure {
  status: 422 | 503 | 500
  message: string
}

function codeOf(e: unknown): string {
  return typeof e === 'object' && e !== null && 'code' in e && typeof e.code === 'string'
    ? e.code
    : ''
}

/** Maps an error from opening or querying a jig database to a status and a message the user can act on. */
export function describeDbError(e: unknown): ApiFailure {
  const code = codeOf(e)
  const text = e instanceof Error ? e.message : String(e)
  if (code === 'SQLITE_NOTADB' || code === 'SQLITE_CORRUPT' || code.startsWith('SQLITE_CORRUPT_')) {
    return {
      status: 422,
      message:
        "This project's .jig/jig.db is not a readable jig database. Check the file, or run jig in that project to recreate it.",
    }
  }
  if (
    code === 'SQLITE_BUSY' ||
    code === 'SQLITE_LOCKED' ||
    code.startsWith('SQLITE_BUSY_') ||
    code.startsWith('SQLITE_LOCKED_')
  ) {
    return {
      status: 503,
      message: 'jig is writing to this database right now. Reload in a moment.',
    }
  }
  if (/no such (table|column)|has no column named/i.test(text)) {
    return {
      status: 422,
      message: 'This database was made by a jig version jig-board does not know. Update jig-board.',
    }
  }
  return { status: 500, message: `Could not read this project's jig database: ${text}` }
}
