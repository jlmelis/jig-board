// API contract shared by server/ and src/. Add each endpoint's response type here.

export type Health = { ok: true; roots: string[] }

export type Project = {
  id: string
  name: string
  path: string
  runs: number
  lastRunAt: string | null
  error?: string
}

export type ProjectsResponse = { roots: string[]; configPath: string; projects: Project[] }
