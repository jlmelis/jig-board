// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { formatCost } from '../lib/format'
import Project from './Project'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function mount(fetchImpl: (url: string) => Promise<unknown>) {
  vi.stubGlobal('fetch', vi.fn(fetchImpl))
  render(
    <MemoryRouter initialEntries={['/p/a1']}>
      <Routes>
        <Route path="/p/:id" element={<Project />} />
      </Routes>
    </MemoryRouter>,
  )
}

const json = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) })

it('formats cost', () => {
  expect(formatCost(1.234)).toBe('$1.23')
  expect(formatCost(null)).toBe('—')
})

it('shows the project name and a table of runs linking to details', async () => {
  mount((url) =>
    url === '/api/projects'
      ? json({ roots: [], projects: [{ id: 'a1', name: 'alpha', path: '/x', runs: 1 }] })
      : json({
          runs: [
            {
              id: 7,
              title: 'Add widgets',
              outcome: null,
              rounds: 3,
              profile: 'fast',
              reviewerProfile: null,
              testerProfile: null,
              costUsd: null,
              startedAt: new Date().toISOString(),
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
  expect(screen.getByText('fast')).toBeTruthy()
  expect(screen.getByText('—')).toBeTruthy()
})

it('says what went wrong on error', async () => {
  mount(() => json({ error: 'Unknown project.' }, 404))
  expect((await screen.findByRole('alert')).textContent).toContain('Unknown project.')
})
