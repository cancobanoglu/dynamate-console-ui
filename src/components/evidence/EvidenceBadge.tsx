import { cn } from '../../lib/utils'
import type { EvidenceClass } from '../../types'

const STYLES: Record<string, string> = {
  FACT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  POLICY: 'bg-amber-50 text-amber-800 border-amber-200',
  AI_ASSESSMENT: 'bg-violet-50 text-violet-700 border-violet-200',
}

export function EvidenceBadge({
  value,
  className,
}: {
  value?: EvidenceClass | string | null
  className?: string
}) {
  const label = (value || 'FACT').toUpperCase()
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide',
        STYLES[label] ?? 'bg-gray-50 text-gray-600 border-gray-200',
        className
      )}
    >
      {label.replace('_', ' ')}
    </span>
  )
}
