import { useEffect, useState } from 'react'
import { THEMES, applyTheme, readTheme, saveTheme, systemMedia, type Theme } from '../lib/theme'

const LABELS: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' }

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState<Theme>(readTheme)

  useEffect(() => {
    const media = systemMedia()
    const update = () => applyTheme(theme, media.matches)
    update()
    if (theme !== 'system') return
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [theme])

  function choose(next: Theme) {
    saveTheme(next)
    setTheme(next)
  }

  return (
    <fieldset className="flex rounded-lg border border-line bg-raised p-0.5">
      <legend className="sr-only">Theme</legend>
      {THEMES.map((value) => (
        <label key={value} className="relative">
          <input
            type="radio"
            name="theme"
            value={value}
            checked={theme === value}
            onChange={() => choose(value)}
            className="peer sr-only"
          />
          <span className="block cursor-pointer rounded-md px-2.5 py-1 text-sm text-muted peer-checked:bg-accent peer-checked:text-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
            {LABELS[value]}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
