export type Theme = 'system' | 'light' | 'dark'

export const THEMES: readonly Theme[] = ['system', 'light', 'dark']

const STORAGE_KEY = 'theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

function isTheme(value: unknown): value is Theme {
  return value === 'system' || value === 'light' || value === 'dark'
}

/** Reads the saved choice; anything missing or invalid means `system`. */
export function readTheme(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return isTheme(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage may be blocked; the choice still applies for this page view.
  }
}

/** Whether the page should be dark, given the choice and the OS preference. */
export function isDark(theme: Theme, systemDark: boolean): boolean {
  return theme === 'dark' || (theme === 'system' && systemDark)
}

export function systemMedia(): MediaQueryList {
  return matchMedia(DARK_QUERY)
}

export function applyTheme(theme: Theme, systemDark: boolean): void {
  document.documentElement.classList.toggle('dark', isDark(theme, systemDark))
}
