import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  CornerDownRight,
  FilePenLine,
  FileText,
  HelpCircle,
  MessageSquareText,
  Search,
  Terminal,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { ActivityStep, StepKind } from '../../domain/runActivity'
import { useT } from '../../i18n/context'
import { absoluteTime, cn, elapsedClock } from '../../lib/utils'
import type { LogAction } from '../../types'

interface StepRowProps {
  step: ActivityStep
  /** Given when the step's file is among the recorded changes. */
  onOpenChange?: () => void
}

const ICONS: Record<StepKind, LucideIcon> = {
  platform: CircleDot,
  read: FileText,
  edit: FilePenLine,
  command: Terminal,
  search: Search,
  tool: Wrench,
  note: MessageSquareText,
  question: HelpCircle,
  answer: CornerDownRight,
  finished: CheckCircle2,
  failed: AlertTriangle,
}

const ICON_CLASSES: Partial<Record<StepKind, string>> = {
  edit: 'text-text-primary',
  question: 'text-status-waiting',
  finished: 'text-status-done',
  failed: 'text-status-failed',
}

const SPOKEN: StepKind[] = ['note', 'question', 'answer', 'finished', 'failed']

/** Records of the platform itself that the console has words for; the rest show their own name. */
const PLATFORM_STEPS = [
  'task_started',
  'workspace_preparing',
  'workspace_ready',
  'agent_running',
  'checkpoint_timeout',
  'run_stopped',
  'task_result_amended',
] as const satisfies LogAction[]

/** One thing that happened in a run. */
export function StepRow({ step, onOpenChange }: StepRowProps) {
  const t = useT()
  const Icon = ICONS[step.kind]
  const spoken = SPOKEN.includes(step.kind)
  const quiet = step.kind === 'platform' || step.kind === 'read' || step.kind === 'search'

  return (
    <li className="flex items-start gap-2 py-1.5 text-base sm:gap-3">
      <time
        dateTime={step.at}
        title={absoluteTime(step.at)}
        className="w-10 flex-shrink-0 text-right font-mono text-sm leading-5 tabular-nums text-text-secondary sm:w-14"
      >
        {elapsedClock(step.elapsedSeconds)}
      </time>
      <Icon size={15} className={cn('mt-0.5 flex-shrink-0 text-text-secondary', ICON_CLASSES[step.kind])} />
      <span className="w-[4.75rem] flex-shrink-0 text-sm leading-5 text-text-secondary empty:hidden sm:w-24">
        {step.kind !== 'platform' && t(`task.step.${step.kind}`)}
      </span>
      <span
        className={cn(
          'min-w-0 flex-1 break-words',
          quiet ? 'text-text-secondary' : 'text-text-primary',
          !spoken && step.kind !== 'platform' && 'font-mono text-sm leading-5 [font-variant-ligatures:none]',
          spoken && 'whitespace-pre-line',
          // The whole of it is the task's result, which has a place of its own.
          step.kind === 'finished' && 'line-clamp-6'
        )}
      >
        {onOpenChange ? (
          <button
            type="button"
            aria-label={t('task.activity.toChange', { path: step.subject })}
            onClick={onOpenChange}
            className="break-all text-left underline decoration-border-strong underline-offset-2 hover:decoration-current"
          >
            {step.subject}
          </button>
        ) : (
          step.subject || (step.kind === 'platform' && platformStep(step.action, t))
        )}
      </span>
    </li>
  )
}

function platformStep(action: LogAction, t: ReturnType<typeof useT>): string {
  const known = PLATFORM_STEPS.find((step) => step === action)
  return known ? t(`task.step.${known}`) : action.replaceAll('_', ' ')
}
