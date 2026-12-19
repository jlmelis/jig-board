// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { formatCost } from '../lib/format'
import Project from './Project'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function mount(fetchImpl: (url: string) => Promise<unknown>, signals: unknown[] = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url.includes('/signals?window=30')
        ? json({ project: { id: 'a1', name: 'alpha' }, window: 30, signals })
        : url.includes('/quality?window=30')
          ? json(quality())
          : fetchImpl(url),
    ),
  )
  render(
    <MemoryRouter initialEntries={['/p/a1']}>
      <Routes>
        <Route path="/p/:id" element={<Project />} />
      </Routes>
    </MemoryRouter>,
  )
}

const rate = (hits: number, samples: number) => ({
  hits,
  samples,
  value: samples === 0 ? null : hits / samples,
})

const quality = (handEdit = rate(0, 0)) => ({
  project: { id: 'a1', name: 'alpha' },
  window: 30,
  handEdit: { all: handEdit, reviewerOn: rate(0, 0), reviewerOff: rate(0, 0) },
  reviewHit: rate(0, 0),
  reviewFix: rate(0, 0),
})

const json = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) })

it('formats cost', () => {
  expect(formatCost(1.234)).toBe('$1.23')
  expect(formatCost(null)).toBe('—')
})

it('shows the project name and a table of runs linking to details', async () => {
  mount((url) =>
    url.includes('/summary')
      ? json({ project: { id: 'a1', name: 'alpha' }, window: 30, profiles: [] })
      : json({
          project: { id: 'a1', name: 'alpha' },
          runs: [
            {
              id: 7,
              title: 'Add widgets',
              outcome: null,
              rounds: 3,
              profile: 'fast',
              reviewerProfile: null,
              costUsd: null,
              startedAt: new Date().toISOString(),
              finishedAt: null,
              prUrl: null,
              prState: null,
            },
            {
              id: 6,
              title: 'Fix bug',
              outcome: 'merged',
              rounds: 1,
              profile: 'slow',
              reviewerProfile: null,
              costUsd: 1.5,
              startedAt: null,
              finishedAt: null,
              prUrl: null,
              prState: null,
            },
          ],
        }),
  )
  expect(screen.getByLabelText('Loading runs')).toBeTruthy()
  const link = await screen.findByRole('link', { name: 'Add widgets' })
  expect(link.getAttribute('href')).toBe('/p/a1/runs/7')
  expect(screen.getByRole('heading', { name: 'alpha' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: 'fast' })).toBeTruthy()
  const cost = screen.getByText('$1.50')
  expect(cost.className).toContain('text-right')
  expect(screen.getByText('3').className).toContain('text-right')
  expect(screen.getByText('#7').className).toContain('text-right')
})

it('says what went wrong on error', async () => {
  mount(() => json({ error: 'Unknown project.' }, 404))
  expect((await screen.findByRole('alert')).textContent).toContain('Unknown project.')
})

it('shows a card per profile above the runs table', async () => {
  mount((url) =>
    url.includes('/summary?window=30')
      ? json({
          project: { id: 'a1', name: 'alpha' },
          window: 30,
          profiles: [
            {
              profile: 'turbo',
              runs: 4,
              greenRate: 0.75,
              firstPassRate: 0.5,
              medianRounds: 2,
              medianMinutes: null,
              costPerGreen: 1.25,
            },
          ],
        })
      : json({ project: { id: 'a1', name: 'alpha' }, runs: [] }),
  )
  expect(await screen.findByRole('heading', { name: 'turbo' })).toBeTruthy()
  expect(screen.getByText('75%')).toBeTruthy()
  expect(screen.getByText('50%')).toBeTruthy()
  expect(screen.getByText('$1.25')).toBeTruthy()
  expect(screen.getByText('4 runs')).toBeTruthy()
  expect(screen.getByText('—')).toBeTruthy()
})

it('lists firing signals first with advice, then ok, then waiting as samples/minimum', async () => {
  const base = { threshold: 0.2, minSamples: 10, advice: '' }
  mount(
    (url) =>
      url.includes('/summary')
        ? json({ project: { id: 'a1', name: 'alpha' }, window: 30, profiles: [] })
        : json({ project: { id: 'a1', name: 'alpha' }, runs: [] }),
    [
      { ...base, key: 'timeout', hits: 0, samples: 3, value: 0, state: 'wait' },
      { ...base, key: 'stalled', hits: 0, samples: 12, value: 0, state: 'ok' },
      {
        ...base,
        key: 'first_failure',
        subject: 'lint',
        hits: 8,
        samples: 12,
        value: 0.67,
        state: 'fire',
        advice: 'Put it in AGENTS.md.',
      },
    ],
  )
  expect(await screen.findByText('first failure: lint')).toBeTruthy()
  expect(screen.getByText('Put it in AGENTS.md.')).toBeTruthy()
  expect(screen.getByText('3/10')).toBeTruthy()
  const names = screen.getAllByRole('listitem').map((li) => li.textContent ?? '')
  const order = ['first failure', 'stalled', 'timeout'].map((n) =>
    names.findIndex((t) => t.startsWith(n)),
  )
  expect(order).toEqual([...order].sort((a, b) => a - b))
  expect(order.every((i) => i >= 0)).toBe(true)
})

it('filters the table from the URL and the controls, leaving the rest alone', async () => {
  const mk = (id: number, title: string, profile: string, outcome: string | null) => ({
    id,
    title,
    outcome,
    rounds: 1,
    profile,
    reviewerProfile: null,
    costUsd: null,
    startedAt: null,
    finishedAt: null,
    prUrl: null,
    prState: null,
  })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url.includes('/quality')
        ? json(quality())
        : url.includes('/signals')
          ? json({ project: { id: 'a1', name: 'alpha' }, window: 30, signals: [] })
          : url.includes('/summary')
            ? json({ project: { id: 'a1', name: 'alpha' }, window: 30, profiles: [] })
            : json({
                project: { id: 'a1', name: 'alpha' },
                runs: [
                  mk(1, 'Add widgets', 'fast', 'published'),
                  mk(2, 'Fix bug', 'slow', 'timeout'),
                  mk(3, 'Widget polish', 'slow', 'published'),
                ],
              }),
    ),
  )
  render(
    <MemoryRouter initialEntries={['/p/a1?profile=slow&outcome=published']}>
      <Routes>
        <Route path="/p/:id" element={<Project />} />
      </Routes>
    </MemoryRouter>,
  )
  expect(await screen.findByRole('link', { name: 'Widget polish' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Fix bug' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Add widgets' })).toBeNull()
  expect(screen.getByText('Showing 1 of 3 runs')).toBeTruthy()

  fireEvent.click(screen.getByRole('checkbox', { name: 'timeout' }))
  expect(screen.getByText('Showing 2 of 3 runs')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Search titles'), { target: { value: 'fix' } })
  expect(screen.getByText('Showing 1 of 3 runs')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Fix bug' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(screen.getByText('Showing 3 of 3 runs')).toBeTruthy()
})

it('shows quality rates with samples, or waiting for data below 10', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url.includes('/quality')
        ? json({
            ...quality(rate(4, 12)),
            reviewHit: rate(2, 6),
          })
        : url.includes('/signals')
          ? json({ project: { id: 'a1', name: 'alpha' }, window: 30, signals: [] })
          : url.includes('/summary')
            ? json({ project: { id: 'a1', name: 'alpha' }, window: 30, profiles: [] })
            : json({ project: { id: 'a1', name: 'alpha' }, runs: [] }),
    ),
  )
  render(
    <MemoryRouter initialEntries={['/p/a1']}>
      <Routes>
        <Route path="/p/:id" element={<Project />} />
      </Routes>
    </MemoryRouter>,
  )
  expect(await screen.findByText('33%')).toBeTruthy()
  expect(screen.getByText(/of 12 merged runs/)).toBeTruthy()
  expect(screen.getByText(/waiting for data \(6\/10\)/)).toBeTruthy()
})
