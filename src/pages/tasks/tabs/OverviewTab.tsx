import { AlertTriangle, ArrowRight, Info } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { ReviewResultPanel } from '../../../components/reviews/ReviewResultPanel'
import { ChangeCounts } from '../../../components/tasks/ChangeCounts'
import { IgnoredFiles } from '../../../components/tasks/IgnoredFiles'
import { KeptWorkNote } from '../../../components/tasks/KeptWorkNote'
import { LogConnection } from '../../../components/tasks/LogConnection'
import { NoChangesReason } from '../../../components/tasks/NoChangesReason'
import { StepRow } from '../../../components/tasks/StepRow'
import type { TaskLogState } from '../../../components/tasks/useTaskLog'
import { TabSection } from '../../../components/ui/TabSection'
import type { ActivityStep } from '../../../domain/runActivity'
import { outcomeOf } from '../../../domain/taskOutcome'
import { isOver } from '../../../domain/taskProgress'
import type { ChangedFile, ChangeTotals } from '../../../domain/unifiedDiff'
import { useT } from '../../../i18n/context'
import type { Task } from '../../../types'

interface OverviewTabProps {
  task: Task
  steps: ActivityStep[]
  logState: TaskLogState
  /** null: no change is recorded. */
  changes: { files: ChangedFile[]; totals: ChangeTotals } | null
  /** Without a path: the changes as a whole. */
  onShowChanges: (path?: string) => void
  onShowActivity: () => void
}

const LAST_STEPS = 6
const FILES_SHOWN = 8

/** What came of the task; while it runs, what it is doing. */
export function OverviewTab({ task, steps, logState, changes, onShowChanges, onShowActivity }: OverviewTabProps) {
  const t = useT()
  const criteria = task.context?.acceptance_criteria ?? []
  const wantsChanges = task.kind === 'coding' && isOver(task)
  const { ignored, kept } = outcomeOf(task)

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-4">
        <Outcome task={task} />
        {kept && <KeptWorkNote kept={kept} />}
        {task.status !== 'done' && (
          <LastSteps task={task} steps={steps} logState={logState} onShowActivity={onShowActivity} />
        )}
      </div>
      <div className="min-w-0 space-y-4">
        {changes ? (
          <ChangeSummary changes={changes} onShowChanges={onShowChanges} />
        ) : (
          wantsChanges && (
            <TabSection title={t('task.changes.none')}>
              <p className="text-text-secondary">
                <NoChangesReason task={task} />
              </p>
            </TabSection>
          )
        )}
        {ignored && <IgnoredFiles ignored={ignored} />}
        {criteria.length > 0 && (
          <TabSection title={t('task.overview.criteria')}>
            <ul className="list-disc space-y-1 pl-4 text-text-primary">
              {criteria.map((criterion, index) => (
                <li key={index}>{criterion}</li>
              ))}
            </ul>
          </TabSection>
        )}
      </div>
    </div>
  )
}

function Outcome({ task }: { task: Task }) {
  const t = useT()
  const { note } = outcomeOf(task)
  if (task.status === 'done') return <Result task={task} />
  if (task.status === 'cancelled') {
    return (
      <TabSection title={t('task.overview.cancelled')}>
        {task.error && <p className="whitespace-pre-line text-text-primary">{task.error}</p>}
      </TabSection>
    )
  }
  if (task.status !== 'failed') return null
  return (
    <section className="note note-bad">
      <AlertTriangle size={18} className="mt-[3px] flex-shrink-0" />
      <div className="min-w-0">
        <h2 className="mb-1">{t('task.overview.failed')}</h2>
        <p className="whitespace-pre-line break-words">
          {task.error || t('task.overview.noError')}
        </p>
        {note && <p className="mt-2">{note}</p>}
      </div>
    </section>
  )
}

function Result({ task }: { task: Task }) {
  const t = useT()
  const { summary, note } = outcomeOf(task)
  if (task.kind === 'review' && task.result) {
    return (
      <TabSection title={t('task.overview.review')}>
        <ReviewResultPanel result={task.result as Record<string, never>} context={task.context ?? null} />
      </TabSection>
    )
  }
  return (
    <TabSection title={t(task.kind === 'investigation' ? 'task.overview.findings' : 'task.overview.result')}>
      {note && (
        <p className="mb-3 flex items-start gap-2 text-text-secondary">
          <Info size={14} className="mt-0.5 flex-shrink-0" />
          {note}
        </p>
      )}
      {summary ? (
        <div className="task-result-md max-w-[80ch]">
          <ReactMarkdown>{summary}</ReactMarkdown>
        </div>
      ) : (
        <p className="text-text-secondary">{t('task.overview.noResult')}</p>
      )}
    </TabSection>
  )
}

function LastSteps({
  task,
  steps,
  logState,
  onShowActivity,
}: Pick<OverviewTabProps, 'task' | 'steps' | 'logState' | 'onShowActivity'>) {
  const t = useT()
  const lost = logState === 'lost'
  // The error stands above already.
  const last = steps.filter((step) => step.kind !== 'failed').slice(-LAST_STEPS)
  return (
    <TabSection
      title={t(isOver(task) || lost ? 'task.overview.lastSteps' : 'task.overview.now')}
      actions={
        <>
          {lost && <LogConnection state={logState} />}
          <ShowAll label={t('task.overview.allSteps')} onClick={onShowActivity} />
        </>
      }
    >
      {last.length > 0 ? (
        <ol className="divide-y divide-border">
          {last.map((step) => (
            <StepRow key={step.id} step={step} />
          ))}
        </ol>
      ) : (
        <p className="text-text-secondary">{t('task.overview.nothingYet')}</p>
      )}
    </TabSection>
  )
}

function ChangeSummary({
  changes: { files, totals },
  onShowChanges,
}: {
  changes: NonNullable<OverviewTabProps['changes']>
  onShowChanges: OverviewTabProps['onShowChanges']
}) {
  const t = useT()
  const unlisted = totals.files - Math.min(files.length, FILES_SHOWN)
  return (
    <TabSection
      title={totals.files === 1 ? t('task.changes.oneFile') : t('task.changes.files', { n: totals.files })}
      actions={<ShowAll label={t('task.overview.allChanges')} onClick={() => onShowChanges()} />}
    >
      <ul className="-mx-2">
        {files.slice(0, FILES_SHOWN).map((file, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={() => onShowChanges(file.path)}
              className="flex w-full items-baseline gap-3 rounded-[6px] px-2 py-1 text-left hover:bg-surface-muted"
            >
              <span className="min-w-0 flex-1 break-all font-mono text-sm text-text-primary">{file.path}</span>
              <ChangeCounts added={file.added} removed={file.removed} />
            </button>
          </li>
        ))}
      </ul>
      {unlisted > 0 && (
        <p className="mt-1 text-sm text-text-secondary">{t('task.overview.moreFiles', { n: unlisted })}</p>
      )}
    </TabSection>
  )
}

function ShowAll({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-sm font-medium text-text-secondary hover:text-text-primary"
    >
      {label}
      <ArrowRight size={13} />
    </button>
  )
}
