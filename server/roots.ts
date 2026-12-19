import { homedir } from 'node:os'
import { join } from 'node:path'

/** Expands a leading `~` to the home folder. */
export function expandHome(p: string, home: string = homedir()): string {
  if (p === '~') return home
  if (p.startsWith('~/')) return join(home, p.slice(2))
  return p
}

type RootsSource = 'arguments' | 'JIG_BOARD_ROOTS' | 'config file' | 'none'

export type ChosenRoots = {
  roots: string[]
  source: RootsSource
  /** One-line warning when the config file was unusable. */
  warning?: string
}

/** Absolute path of the config file. */
export function configFilePath(
  env: Record<string, string | undefined>,
  home: string = homedir(),
): string {
  const xdg = env.XDG_CONFIG_HOME
  return join(xdg ? xdg : join(home, '.config'), 'jig-board', 'config.json')
}

type ConfigRoots = { roots: string[] } | { problem: string }

function parseConfigRoots(text: string): ConfigRoots {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { problem: 'it is not valid JSON' }
  }
  const roots =
    typeof data === 'object' && data !== null ? (data as { roots?: unknown }).roots : undefined
  if (!Array.isArray(roots) || !roots.every((r): r is string => typeof r === 'string')) {
    return { problem: '"roots" must be an array of strings' }
  }
  return { roots: roots.filter(Boolean) }
}

/**
 * Picks the folders to scan: arguments, else JIG_BOARD_ROOTS, else the config
 * file. The first source naming at least one folder wins. Pure: no I/O.
 * `configText` is the file's contents, or null when the file does not exist.
 */
export function chooseRoots(input: {
  args: readonly string[]
  env: Record<string, string | undefined>
  configText: string | null
  configPath: string
  home?: string
}): ChosenRoots {
  const { args, env, configText, configPath, home } = input
  const expand = (list: readonly string[]) => list.map((r) => expandHome(r, home))

  const fromArgs = args.filter(Boolean)
  if (fromArgs.length) return { roots: expand(fromArgs), source: 'arguments' }

  const fromEnv = (env.JIG_BOARD_ROOTS ?? '').split(':').filter(Boolean)
  if (fromEnv.length) return { roots: expand(fromEnv), source: 'JIG_BOARD_ROOTS' }

  if (configText === null) return { roots: [], source: 'none' }
  const parsed = parseConfigRoots(configText)
  if ('problem' in parsed) {
    return {
      roots: [],
      source: 'none',
      warning: `jig-board: ignoring ${configPath}: ${parsed.problem}. Starting with no folders.`,
    }
  }
  if (!parsed.roots.length) return { roots: [], source: 'none' }
  return { roots: expand(parsed.roots), source: 'config file' }
}
