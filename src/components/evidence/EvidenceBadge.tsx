import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { EvidenceClass } from '../../types'

const STYLES: Record<string, string> = {
  FACT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  POLICY: 'bg-amber-50 text-amber-800 border-amber-200',
  INFERENCE: 'bg-sky-50 text-sky-700 border-sky-200',
  AI_ASSESSMENT: 'bg-violet-50 text-violet-700 border-violet-200',
}

const TIPS = new Set(['FACT', 'POLICY', 'INFERENCE', 'AI_ASSESSMENT', 'UNKNOWN'])

/**
 * An evidence-class chip that explains itself on hover.
 *
 * The classes are the platform's spine, but a bare "POLICY" pill reads as
 * jargon — the user said so twice. The explanation rides the native title
 * so it works inside every container, including the overflow-hidden ones
 * where a styled popover would clip.
 */
export function EvidenceBadge({
  value,
  className,
}: {
  value?: EvidenceClass | string | null
  className?: string
}) {
  const t = useT()
  const label = (value || 'FACT').toUpperCase()
  const tip = TIPS.has(label)
    ? t(`evidence.tip.${label}` as Parameters<typeof t>[0])
    : undefined
  return (
    <span
      title={tip}
      className={cn(
        'inline-flex cursor-help items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide',
        STYLES[label] ?? 'bg-gray-50 text-gray-600 border-gray-200',
        className
      )}
    >
      {label.replace('_', ' ')}
    </span>
  )
}
