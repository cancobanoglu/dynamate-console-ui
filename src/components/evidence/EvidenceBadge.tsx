import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { EvidenceClass } from '../../types'
import { Tag } from '../ui/Tag'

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
    <Tag title={tip} className={cn('cursor-help', className)}>
      {label.replace('_', ' ')}
    </Tag>
  )
}
