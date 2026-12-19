// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import CostChart from './CostChart'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function mount(runs: unknown[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ project: { id: 'a', name: 'a' }, runs }),
      }),
    ),
  )
  return render(<CostChart projectId="a" />)
}

it('shows a bar per day and the amount on focus', async () => {
  mount([{ startedAt: new Date().toISOString(), costUsd: 1.5 }])
  const bars = await screen.findAllByRole('img')
  expect(bars).toHaveLength(30)
  const last = bars[29]
  if (!last) throw new Error('no bar')
  fireEvent.focus(last)
  expect(screen.getAllByText('$1.50').length).toBeGreaterThan(0)
  expect(last.getAttribute('aria-label')).toContain('$1.50')
})

it('renders nothing when no run has a cost', async () => {
  const { container } = mount([])
  await vi.waitFor(() => expect(screen.queryByLabelText('Loading cost chart')).toBeNull())
  expect(container.textContent).toBe('')
})
