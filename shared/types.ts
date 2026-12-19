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

export type ProjectsResponse = { roots: string[]; projects: Project[] }

export type Run = {
  id: number
  title: string
  outcome: string | null
  rounds: number
  profile: string
  reviewerProfile: string | null
  testerProfile: string | null
  costUsd: number | null
  startedAt: string | null
  finishedAt: string | null
  prUrl: string | null
  prState: string | null
}

export type RunsResponse = { project: { id: string; name: string }; runs: Run[] }
