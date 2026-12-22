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

export type RoleCosts = {
  build: number | null
  fix: number | null
  holdout: number | null
  review: number | null
}

export type Run = {
  id: number
  title: string
  outcome: string | null
  rounds: number
  profile: string
  reviewerProfile: string | null
  costUsd: number | null
  roleCosts: RoleCosts
  startedAt: string | null
  finishedAt: string | null
  prUrl: string | null
  prState: string | null
}

export type RunsResponse = { project: { id: string; name: string }; runs: Run[] }

export type ProfileSummary = {
  profile: string
  runs: number
  greenRate: number
  firstPassRate: number
  medianRounds: number | null
  medianMinutes: number | null
  costPerGreen: number | null
}

export type SummaryResponse = {
  project: { id: string; name: string }
  window: number
  profiles: ProfileSummary[]
}

export type UsageRole = {
  role: string
  model: string | null
  calls: number
  runs: number
  medianInputTokens: number | null
  medianOutputTokens: number | null
  totalCost: number | null
  medianCostPerRun: number | null
  costShare: number | null
}

export type UsageResponse = {
  project: { id: string; name: string }
  window: number
  roles: UsageRole[]
}

type GateResult = { name: string; kind: string; passed: boolean; durationSec: number }

export type RoundDetail = {
  round: number
  agentSec: number
  agentRc: number
  timedOut: boolean
  gates: GateResult[]
}

export type Holdout = { tests: number; failures: number; errors: number; retried: boolean }

export type Finding = {
  file: string
  line: number | null
  severity: string
  note: string
  /** Review pass the finding came from, 1 for databases without passes. */
  pass: number
}

/** A holdout test the reviewer withdrew: `file` is the test name, `note` the reason. */
export type Withdrawal = { file: string; note: string }

export type RunDetailResponse = {
  project: { id: string; name: string }
  run: Run
  rounds: RoundDetail[]
  holdout: Holdout | null
  findings: Finding[]
  withdrawals: Withdrawal[]
  intent: string
}

type SignalState = 'fire' | 'ok' | 'wait'

export type Signal = {
  key: string
  hits: number
  samples: number
  value: number | null
  threshold: number
  minSamples: number
  state: SignalState
  advice: string
  subject?: string
}

export type SignalsResponse = {
  project: { id: string; name: string }
  window: number
  signals: Signal[]
}

export type CostPoint = { startedAt: string; costUsd: number }

export type CostsResponse = {
  project: { id: string; name: string }
  /** Runs with a cost that started in roughly the last 30 days; the web buckets them by local date. */
  runs: CostPoint[]
}
