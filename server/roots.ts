import { homedir } from 'node:os'
import { join } from 'node:path'

/** Expands a leading `~` to the home folder. */
export function expandHome(p: string, home: string = homedir()): string {
  if (p === '~') return home
  if (p.startsWith('~/')) return join(home, p.slice(2))
  return p
}

type RootsSource = 'arguments' | 'JIG_BOARD_ROOTS' | 'none'

export type ChosenRoots = { roots: string[]; source: RootsSource }

/**
 * Picks the folders to scan: arguments, else JIG_BOARD_ROOTS (colon-separated).
 * A leading `~` is expanded. Pure: no I/O.
 */
export function chooseRoots(input: {
  args: readonly string[]
  env: Record<string, string | undefined>
  home?: string
}): ChosenRoots {
  const { args, env, home } = input
  const expand = (list: readonly string[]) => list.map((r) => expandHome(r, home))

  const fromArgs = args.filter(Boolean)
  if (fromArgs.length) return { roots: expand(fromArgs), source: 'arguments' }

  const fromEnv = (env.JIG_BOARD_ROOTS ?? '').split(':').filter(Boolean)
  if (fromEnv.length) return { roots: expand(fromEnv), source: 'JIG_BOARD_ROOTS' }

  return { roots: [], source: 'none' }
}
