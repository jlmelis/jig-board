// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import type { ProjectsResponse } from '../../shared/types'
import Projects from './Projects'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function mount(fetchImpl: () => Promise<unknown>) {
  vi.stubGlobal('fetch', vi.fn(fetchImpl))
  render(
    <MemoryRouter>
      <Projects />
    </MemoryRouter>,
  )
}

const ok = (body: ProjectsResponse) => () =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

it('shows skeleton rows while loading', () => {
  mount(() => new Promise(() => {}))
  expect(screen.getByLabelText('Loading projects')).toBeTruthy()
})

it('lists projects with links, counts and errors', async () => {
  const recent = new Date(Date.now() - 3 * 3600_000).toISOString()
  mount(
    ok({
      roots: ['/code'],
      configPath: '/cfg/config.json',
      projects: [
        { id: 'a1', name: 'alpha', path: '/code/alpha', runs: 4, lastRunAt: recent },
        {
          id: 'b2',
          name: 'beta',
          path: '/code/beta',
          runs: 0,
          lastRunAt: null,
          error: 'Broken db',
        },
      ],
    }),
  )
  const alpha = await screen.findByRole('link', { name: /alpha/ })
  expect(alpha.getAttribute('href')).toBe('/p/a1')
  expect(screen.getByText('4 runs')).toBeTruthy()
  expect(screen.getByText('3 hours ago')).toBeTruthy()
  expect(screen.getByTitle('/code/alpha')).toBeTruthy()
  expect(screen.getByText('Broken db')).toBeTruthy()
  expect(screen.queryByText('0 runs')).toBeNull()
})

it('explains how to scan other folders when empty', async () => {
  mount(ok({ roots: ['/code', '/work'], configPath: '/cfg/jig-board/config.json', projects: [] }))
  expect(await screen.findByText('No jig projects found')).toBeTruthy()
  expect(screen.getByText('/work')).toBeTruthy()
  expect(screen.getByText(/npm run dev:api/)).toBeTruthy()
  expect(screen.getByText('/cfg/jig-board/config.json')).toBeTruthy()
  expect(screen.getByText(/"roots"/)).toBeTruthy()
})

it('shows an actionable error when the API fails', async () => {
  mount(() => Promise.reject(new Error('down')))
  expect((await screen.findByRole('alert')).textContent).toContain('is running')
})
