import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

/** The five colour families of the console. Something that states no status is `quiet`. */
export type Tone = 'good' | 'warning' | 'bad' | 'quiet' | 'running'

interface TagProps {
  tone?: Tone
  icon?: ReactNode
  children: ReactNode
  className?: string
  /** Shown when the pointer rests on the label. */
  title?: string
}

const TONES: Record<Tone, string> = {
  good: 'bg-good-bg text-good-fg',
  warning: 'bg-warning-bg text-warning-fg',
  bad: 'bg-bad-bg text-bad-fg',
  quiet: 'bg-quiet-bg text-quiet-fg',
  running: 'bg-running-bg text-running-fg',
}

/** A small label in a rounded box: a status, a source, a count. */
export function Tag({ tone = 'quiet', icon, children, className, title }: TagProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[9px] py-0.5 text-xs font-semibold',
        TONES[tone],
        className
      )}
    >
      {icon}
      {children}
    </span>
  )
}
