import { Link } from 'react-router'
import ThemeSwitcher from './ThemeSwitcher'

export default function Header() {
  return (
    <header className="border-b border-line bg-raised">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="rounded text-lg font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          jig-board
        </Link>
        <ThemeSwitcher />
      </div>
    </header>
  )
}
