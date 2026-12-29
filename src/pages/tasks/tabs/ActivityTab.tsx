import { useState } from 'react'
import { ArrowDown, Check, Copy } from 'lucide-react'
import { LogConnection } from '../../../components/tasks/LogConnection'
import { RawLog } from '../../../components/tasks/RawLog'
import { StepRow } from '../../../components/tasks/StepRow'
import { useFollowLatest } from '../../../components/tasks/useFollowLatest'
import type { TaskLog, TaskLogState } from '../../../components/tasks/useTaskLog'
import { changedFileNamed, stepsIn, type ActivityStep, type StepGroup } from '../../../domain/runActivity'
import type { ChangedFile } from '../../../domain/unifiedDiff'
import { useT } from '../../../i18n/context'
import { cn, formatLogTimestamp } from '../../../lib/utils'
import type { SSELogEvent } from '../../../types'
import type { ActivityView } from './activityView'

interface ActivityTabProps {
  /** An ended run is read from its first step, a running one at its latest. */
  taskOver: boolean
  log: TaskLog
  steps: ActivityStep[]
  changedFiles: ChangedFile[]
  view: ActivityView
  onChooseView: (view: ActivityView) => void
  onOpenChange: (path: string) => void
}

const GROUPS: StepGroup[] = ['all', 'edits', 'commands', 'messages']

/** What the agent did, step by step, while it does it. */
export function ActivityTab({
  taskOver,
  log,
  steps,
  changedFiles,
  view,
  onChooseView,
  onOpenChange,
}: ActivityTabProps) {
  const t = useT()
  const { raw, group } = view
  const { list, following, onScroll, goToLatest } = useFollowLatest(log.events.length, !taskOver)
  const shown = stepsIn(steps, group)

  return (
    <div className="card flex h-full min-h-0 flex-col p-0">
      <div className="flex flex-shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2.5">
        <Choice label={t('task.activity.view')}>
          <Option chosen={!raw} onChoose={() => onChooseView({ ...view, raw: false })}>
            {t('task.activity.steps')}
          </Option>
          <Option chosen={raw} onChoose={() => onChooseView({ ...view, raw: true })}>
            {t('task.activity.raw')}
          </Option>
        </Choice>
        {!raw && (
          <Choice label={t('task.activity.filter')}>
            {GROUPS.map((each) => (
              <Option key={each} chosen={group === each} onChoose={() => onChooseView({ ...view, group: each })}>
                {t(`task.activity.${each}`)} {stepsIn(steps, each).length}
              </Option>
            ))}
          </Choice>
        )}
        <span className="ml-auto flex items-center gap-3">
          {raw && <CopyLog events={log.events} />}
          {/* The log of an ended task stays open a little longer, for what the platform still records. */}
          {!(taskOver && log.state === 'live') && <LogConnection state={log.state} />}
        </span>
      </div>

      <div className="relative min-h-0 flex-1">
        <div ref={list} onScroll={onScroll} className="h-full overflow-y-auto">
          {raw ? (
            <RawLog events={log.events} />
          ) : shown.length > 0 ? (
            <ol className="divide-y divide-border px-4 py-2">
              {shown.map((step) => {
                const file = step.kind === 'edit' ? changedFileNamed(step.subject, changedFiles) : undefined
                return (
                  <StepRow key={step.id} step={step} onOpenChange={file && (() => onOpenChange(file.path))} />
                )
              })}
            </ol>
          ) : (
            <p className="px-4 py-10 text-center text-[13px] text-text-secondary">
              {t(whyEmpty(steps.length, log.state))}
            </p>
          )}
        </div>
        {!following && log.state === 'live' && (
          <button
            type="button"
            onClick={goToLatest}
            className="btn btn-secondary btn-sm absolute bottom-3 left-1/2 -translate-x-1/2 shadow-md"
          >
            <ArrowDown size={13} />
            {t('task.activity.latest')}
          </button>
        )}
      </div>
    </div>
  )
}

function whyEmpty(allSteps: number, state: TaskLogState) {
  if (allSteps > 0) return 'task.activity.noneOfKind'
  return state === 'ended' ? 'task.activity.none' : 'task.activity.waiting'
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-0.5 rounded-[8px] bg-bg p-0.5">
      {children}
    </div>
  )
}

function Option({
  chosen,
  onChoose,
  children,
}: {
  chosen: boolean
  onChoose: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onChoose}
      className={cn(
        'rounded-[6px] px-2.5 py-1 text-[12.5px] tabular-nums text-text-secondary',
        chosen ? 'bg-surface font-semibold text-text-primary shadow-sm' : 'hover:text-text-primary'
      )}
    >
      {children}
    </button>
  )
}

function rawLogText(events: SSELogEvent[]): string {
  return events
    .map((event) => `[${formatLogTimestamp(event.timestamp)}] [${event.action}] ${event.label ?? ''}`.trimEnd())
    .join('\n')
}

function CopyLog({ events }: { events: SSELogEvent[] }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(rawLogText(events))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="flex items-center gap-1 text-[12.5px] text-text-secondary hover:text-text-primary"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? t('task.activity.copied') : t('task.activity.copy')}
    </button>
  )
}
