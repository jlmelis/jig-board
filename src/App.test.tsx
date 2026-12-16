// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import App from './App'

type Listener = () => void
let systemDark = false
let listeners: Listener[] = []

beforeEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  systemDark = false
  listeners = []
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return systemDark
    },
    addEventListener: (_: string, l: Listener) => listeners.push(l),
    removeEventListener: (_: string, l: Listener) => {
      listeners = listeners.filter((x) => x !== l)
    },
  }))
})

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const isDarkNow = () => document.documentElement.classList.contains('dark')

it('shows the product name and the Projects heading at /', () => {
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  renderAt('/')
  expect(screen.getByRole('link', { name: 'jig-board' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Projects' })).toBeTruthy()
})

it('shows a not-found page with a link home elsewhere', () => {
  renderAt('/nope')
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Back to projects' }).getAttribute('href')).toBe('/')
})

it('offers System, Light and Dark with System selected by default', () => {
  renderAt('/')
  const radios = screen.getAllByRole('radio') as HTMLInputElement[]
  expect(radios.map((r) => r.value)).toEqual(['system', 'light', 'dark'])
  expect((screen.getByRole('radio', { name: 'System' }) as HTMLInputElement).checked).toBe(true)
})

it('restores the saved choice', () => {
  localStorage.setItem('theme', 'dark')
  renderAt('/')
  expect((screen.getByRole('radio', { name: 'Dark' }) as HTMLInputElement).checked).toBe(true)
  expect(isDarkNow()).toBe(true)
})

it('persists and applies a choice', () => {
  renderAt('/')
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
  expect(localStorage.getItem('theme')).toBe('dark')
  expect(isDarkNow()).toBe(true)
  fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
  expect(localStorage.getItem('theme')).toBe('light')
  expect(isDarkNow()).toBe(false)
})

it('follows the OS setting live while on System, but not otherwise', () => {
  renderAt('/')
  expect(isDarkNow()).toBe(false)
  systemDark = true
  act(() => listeners.forEach((l) => l()))
  expect(isDarkNow()).toBe(true)

  fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
  expect(listeners).toHaveLength(0)
  expect(isDarkNow()).toBe(false)
})
