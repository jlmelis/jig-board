import type { RunFilters as Filters } from '../lib/run-filters'
import { hasFilters, IN_PROGRESS, toggle } from '../lib/run-filters'
import { outcomeLabel } from '../lib/outcome'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

function Group({
  legend,
  options,
  selected,
  onChange,
}: {
  legend: string
  options: { value: string; label: string }[]
  selected: string[]
  onChange: (v: string[]) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-medium text-muted">{legend}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(o.value)}
              onChange={() => onChange(toggle(selected, o.value))}
              className={`accent-accent ${focusRing}`}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function RunFilters({
  filters,
  profiles,
  outcomes,
  shown,
  total,
  onChange,
}: {
  filters: Filters
  profiles: string[]
  outcomes: (string | null)[]
  shown: number
  total: number
  onChange: (f: Filters) => void
}) {
  // Keep selected values visible even if no run currently has them.
  const profileValues = [...new Set([...profiles, ...filters.profiles])].sort()
  const outcomeValues = [
    ...new Set([...outcomes.map((o) => o ?? IN_PROGRESS), ...filters.outcomes]),
  ].sort()
  return (
    <div className="mb-3 space-y-3 rounded-lg border border-line bg-raised p-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-muted">
          Search titles
          <input
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ ...filters, q: e.target.value })}
            className={`rounded border border-line bg-surface px-2 py-1 text-sm font-normal text-fg ${focusRing}`}
          />
        </label>
        <button
          type="button"
          disabled={!hasFilters(filters)}
          onClick={() => onChange({ profiles: [], outcomes: [], q: '' })}
          className={`rounded border border-line px-3 py-1 text-sm enabled:hover:bg-surface disabled:text-muted ${focusRing}`}
        >
          Clear filters
        </button>
      </div>
      <Group
        legend="Builder profile"
        options={profileValues.map((p) => ({ value: p, label: p }))}
        selected={filters.profiles}
        onChange={(profiles) => onChange({ ...filters, profiles })}
      />
      <Group
        legend="Outcome"
        options={outcomeValues.map((o) => ({
          value: o,
          label: outcomeLabel(o === IN_PROGRESS ? null : o),
        }))}
        selected={filters.outcomes}
        onChange={(outcomes) => onChange({ ...filters, outcomes })}
      />
      <p className="text-sm text-muted tabular-nums" aria-live="polite">
        Showing {shown} of {total} runs
      </p>
    </div>
  )
}
