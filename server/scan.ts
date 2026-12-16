import { existsSync, readdirSync, lstatSync } from 'node:fs'
import { join, resolve } from 'node:path'

const MAX_DEPTH = 2

function isDir(p: string): boolean {
  try {
    return lstatSync(p).isDirectory()
  } catch {
    return false
  }
}

function subfolders(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.isSymbolicLink())
      .map((e) => e.name)
      .filter((n) => n !== 'node_modules' && !n.startsWith('.'))
      .map((n) => join(dir, n))
  } catch {
    return []
  }
}

/** Folders containing `.jig/jig.db`: a root, or up to two levels below it. */
export function findProjectFolders(roots: readonly string[]): string[] {
  const found = new Set<string>()
  const walk = (dir: string, depth: number): void => {
    if (existsSync(join(dir, '.jig', 'jig.db'))) found.add(dir)
    if (depth >= MAX_DEPTH) return
    for (const child of subfolders(dir)) walk(child, depth + 1)
  }
  for (const root of roots) {
    const abs = resolve(root)
    if (isDir(abs)) walk(abs, 0)
  }
  return [...found]
}
