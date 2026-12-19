/**
 * Loads `.env` from the working folder into process.env, if it exists.
 * Variables already set in the environment win. Returns a warning when the
 * file exists but cannot be read.
 */
export function loadDotEnv(path = '.env'): string | undefined {
  try {
    process.loadEnvFile(path)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    return `jig-board: cannot read ${path}: ${e instanceof Error ? e.message : String(e)}`
  }
  return undefined
}
