import {
  CircleCheck,
  Clock,
  LoaderCircle,
  MessageCircleQuestionMark,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useT } from '../../i18n/context'
import type { TaskStatus } from '../../types'
import { Tag, type Tone } from './Tag'

interface StatusBadgeProps {
  status: TaskStatus
  className?: string
}

const LOOKS: Record<TaskStatus, { tone: Tone; icon: LucideIcon; turns?: boolean }> = {
  pending: { tone: 'quiet', icon: Clock },
  running: { tone: 'running', icon: LoaderCircle, turns: true },
  waiting_human: { tone: 'warning', icon: MessageCircleQuestionMark },
  done: { tone: 'good', icon: CircleCheck },
  failed: { tone: 'bad', icon: TriangleAlert },
  cancelled: { tone: 'quiet', icon: X },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const t = useT()
  const known = status in LOOKS ? status : 'pending'
  const { tone, icon: Icon, turns } = LOOKS[known]

  return (
    <Tag
      tone={tone}
      icon={<Icon size={12} className={turns ? 'shrink-0 motion-safe:animate-spin' : 'shrink-0'} />}
      className={className}
    >
      {t(`task.status.${known}`)}
    </Tag>
  )
}
