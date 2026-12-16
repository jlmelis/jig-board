// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { applyTheme, isDark, readTheme, saveTheme } from './theme'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove('dark')
})

it('resolves dark from the choice and the OS preference', () => {
  expect(isDark('dark', false)).toBe(true)
  expect(isDark('light', true)).toBe(false)
  expect(isDark('system', true)).toBe(true)
  expect(isDark('system', false)).toBe(false)
})

it('defaults to system for missing or invalid values', () => {
  expect(readTheme()).toBe('system')
  localStorage.setItem('theme', 'purple')
  expect(readTheme()).toBe('system')
})

it('round-trips a saved choice', () => {
  saveTheme('dark')
  expect(localStorage.getItem('theme')).toBe('dark')
  expect(readTheme()).toBe('dark')
})

it('toggles the dark class on <html>', () => {
  applyTheme('dark', false)
  expect(document.documentElement.classList.contains('dark')).toBe(true)
  applyTheme('light', true)
  expect(document.documentElement.classList.contains('dark')).toBe(false)
})
