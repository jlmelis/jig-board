// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import type { RunDetailResponse } from '../../shared/types'
import RunDetail from './RunDetail'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function mount(res: { status: number; body: unknown }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({
        ok: res.status < 400,
        status: res.status,
        json: () => Promise.resolve(res.body),
      }),
    ),
  )
  render(
    <MemoryRouter initialEntries={['/p/a1/runs/7']}>
      <Routes>
        <Route path="/p/:id/runs/:runId" element={<RunDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

const detail: RunDetailResponse = {
  project: { id: 'a1', name: 'alpha' },
  run: {
    id: 7,
    title: 'Add widgets',
    outcome: 'published',
    rounds: 1,
    profile: 'fast',
    reviewerProfile: null,
    costUsd: null,
    roleCosts: { build: null, fix: null, holdout: null, review: null },
    startedAt: null,
    finishedAt: null,
    prUrl: 'http://pr/7',
    prState: null,
  },
  rounds: [
    {
      round: 1,
      agentSec: 4,
      agentRc: 0,
      timedOut: false,
      gates: [
        { name: 'lint', kind: 'cmd', passed: false, durationSec: 1 },
        { name: 'test', kind: 'cmd', passed: true, durationSec: 1 },
      ],
    },
  ],
  holdout: { tests: 5, failures: 1, errors: 0, retried: true },
  findings: [
    { file: 'low.ts', line: null, severity: 'low', note: 'minor', pass: 1 },
    { file: 'hi.ts', line: 3, severity: 'high', note: 'major', pass: 1 },
  ],
  withdrawals: [],
  intent: 'one\n<b>two</b>',
}

it('shows title, intent as text, gates, holdout, findings high first and PR link', async () => {
  mount({ status: 200, body: detail })
  expect(await screen.findByRole('heading', { name: 'Add widgets' })).toBeTruthy()
  const intent = screen.getByText(/one/)
  expect(intent.textContent).toBe('one\n<b>two</b>')
  expect(intent.querySelector('b')).toBeNull()
  expect(screen.getByText('lint: fail')).toBeTruthy()
  expect(screen.getByText('test: pass')).toBeTruthy()
  expect(screen.getByText(/5 tests, 1 failures/)).toBeTruthy()
  const heads = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  expect(heads).toEqual(['high', 'low'])
  expect(screen.getByRole('link', { name: 'Pull request' }).getAttribute('href')).toBe(
    'http://pr/7',
  )
})

it('says so when no reviewer ran', async () => {
  mount({
    status: 200,
    body: { ...detail, holdout: null, findings: [], run: { ...detail.run, prUrl: null } },
  })
  expect(await screen.findByText('No reviewer ran.')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Pull request' })).toBeNull()
})

it('shows an error message', async () => {
  mount({ status: 404, body: { error: 'Unknown project or run.' } })
  expect((await screen.findByRole('alert')).textContent).toContain('Unknown project or run.')
})

it('shows findings per pass, newest first, and withdrawn holdout tests', async () => {
  mount({
    status: 200,
    body: {
      ...detail,
      findings: [
        { file: 'old.ts', line: null, severity: 'low', note: 'first', pass: 1 },
        { file: 'new.ts', line: 1, severity: 'high', note: 'second', pass: 2 },
      ],
      withdrawals: [{ file: 'test_flaky', note: 'depends on the clock' }],
    },
  })
  const passes = await screen.findAllByRole('heading', { name: /^Pass \d$/ })
  expect(passes.map((h) => h.textContent)).toEqual(['Pass 2', 'Pass 1'])
  expect(screen.getByRole('heading', { name: 'Withdrawn holdout tests' })).toBeTruthy()
  expect(screen.getByText('test_flaky')).toBeTruthy()
  expect(screen.getByText('depends on the clock')).toBeTruthy()
})
