import { outcomeLabel, outcomeTone, type OutcomeTone } from '../lib/outcome'

const toneClass: Record<OutcomeTone, string> = {
  ok: 'text-ok border-ok',
  warn: 'text-warn border-warn',
  bad: 'text-bad border-bad',
  neutral: 'text-muted border-line',
}

export default function OutcomeBadge({ outcome }: { outcome: string | null }) {
  return (
    <span
      data-tone={outcomeTone(outcome)}
      className={`inline-block rounded-full border bg-raised px-2 py-0.5 text-xs font-medium whitespace-nowrap ${toneClass[outcomeTone(outcome)]}`}
    >
      {outcomeLabel(outcome)}
    </span>
  )
}
