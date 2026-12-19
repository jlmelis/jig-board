import { readFileSync } from 'node:fs'
import { chooseRoots, configFilePath, type ChosenRoots } from './roots'

/** Reads the config file (if any) and chooses the roots. Thin wrapper over chooseRoots. */
export function loadRoots(
  args: readonly string[],
  env: Record<string, string | undefined>,
): ChosenRoots & { configPath: string } {
  const configPath = configFilePath(env)
  let configText: string | null = null
  let readError: string | undefined
  try {
    configText = readFileSync(configPath, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
      readError = `jig-board: cannot read ${configPath}: ${e instanceof Error ? e.message : String(e)}. Starting with no folders.`
    }
  }
  const chosen = chooseRoots({ args, env, configText, configPath })
  return {
    ...chosen,
    warning: chosen.warning ?? (chosen.roots.length ? undefined : readError),
    configPath,
  }
}
