import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useTaskLog } from '../../components/tasks/useTaskLog'
import { stepsOf } from '../../domain/runActivity'
import { outcomeOf } from '../../domain/taskOutcome'
import { isOver, openingTab, rereadAfter, type TaskTab } from '../../domain/taskProgress'
import { changesOf } from '../../domain/unifiedDiff'
import { useT } from '../../i18n/context'
import { tasksApi } from '../../lib/api'
import { cn } from '../../lib/utils'
import type { Task } from '../../types'
import { PendingQuestion } from './PendingQuestion'
import { TaskHeader } from './TaskHeader'
import { ActivityTab } from './tabs/ActivityTab'
import { WHOLE_ACTIVITY } from './tabs/activityView'
import { ChangesTab } from './tabs/ChangesTab'
import { DetailsTab } from './tabs/DetailsTab'
import { OverviewTab } from './tabs/OverviewTab'

const TABS: TaskTab[] = ['overview', 'activity', 'changes', 'details']

export function TaskDetail() {
  const t = useT()
  const { id } = useParams<{ id: string }>()
  const { data: task, isLoading } = useQuery({
    queryKey: ['tasks', id],
    queryFn: () => tasksApi.get(id!),
    enabled: !!id,
    refetchInterval: ({ state }) => (state.data ? rereadAfter(state.data, Date.now()) : false),
  })

  if (task) return <TaskScreen key={task.id} task={task} />
  return (
    <p className="py-20 text-center text-[13px] text-text-secondary">
      {isLoading ? (
        t('task.loading')
      ) : (
        <>
          <span>{t('task.notFound')}</span>{' '}
          <Link to="/tasks" className="underline">
            {t('task.back')}
          </Link>
        </>
      )}
    </p>
  )
}

/** One task from its start to its outcome. Mount it anew for another task: it holds that task's live log. */
function TaskScreen({ task }: { task: Task }) {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  // Fixed at the first look, so that a run coming to its end does not turn the page under the reader.
  const [opening] = useState(() => openingTab(task))
  const tab = TABS.find((known) => known === params.get('tab')) ?? opening

  const [activityView, setActivityView] = useState(WHOLE_ACTIVITY)

  const log = useTaskLog(task.id, {
    // The log repeats the status every few seconds. It is only the sign that there is more to read.
    onStatus: (status) => {
      if (status === task.status) return
      queryClient.invalidateQueries({ queryKey: ['tasks', task.id] }, { cancelRefetch: false })
      queryClient.invalidateQueries({ queryKey: ['checkpoints', 'by-task', task.id] })
    },
    onEnd: () => queryClient.invalidateQueries({ queryKey: ['tasks', task.id] }),
  })

  const steps = useMemo(() => stepsOf(log.events), [log.events])
  const recorded = outcomeOf(task).changes
  const changes = useMemo(() => recorded && changesOf(recorded), [recorded])

  const show = (next: TaskTab) => setParams({ tab: next }, { replace: true })
  /** A step in the browser's history, so that "back" leads to where the reader came from. */
  const showChanges = (path?: string) => setParams(path ? { tab: 'changes', file: path } : { tab: 'changes' })

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col gap-4 lg:h-[calc(100vh-56px)]">
      <TaskHeader task={task} />
      <PendingQuestion task={task} />
      <TabBar shown={tab} changedFiles={changes?.totals.files ?? null} onShow={show} />
      <div
        role="tabpanel"
        id="task-panel"
        aria-labelledby={`task-tab-${tab}`}
        className="h-[70vh] min-h-[20rem] flex-shrink-0 overflow-y-auto lg:h-auto lg:flex-1 lg:flex-shrink"
      >
        {tab === 'overview' && (
          <OverviewTab
            task={task}
            steps={steps}
            logState={log.state}
            changes={changes}
            onShowChanges={showChanges}
            onShowActivity={() => show('activity')}
          />
        )}
        {tab === 'activity' && (
          <ActivityTab
            taskOver={isOver(task)}
            log={log}
            steps={steps}
            changedFiles={changes?.files ?? []}
            view={activityView}
            onChooseView={setActivityView}
            onOpenChange={showChanges}
          />
        )}
        {tab === 'changes' && (
          <ChangesTab
            task={task}
            selectedPath={params.get('file')}
            onSelect={(path) => setParams({ tab: 'changes', file: path }, { replace: true })}
          />
        )}
        {tab === 'details' && <DetailsTab task={task} />}
      </div>
    </div>
  )
}

function TabBar({
  shown,
  changedFiles,
  onShow,
}: {
  shown: TaskTab
  changedFiles: number | null
  onShow: (tab: TaskTab) => void
}) {
  const t = useT()
  return (
    <div
      role="tablist"
      aria-label={t('task.tabs')}
      className="flex flex-shrink-0 gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-border)]"
    >
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          id={`task-tab-${tab}`}
          aria-controls="task-panel"
          aria-selected={tab === shown}
          onClick={() => onShow(tab)}
          className={cn(
            'whitespace-nowrap border-b-2 pb-2.5 pt-1 text-[14px]',
            tab === shown
              ? 'border-text-primary font-semibold text-text-primary'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          )}
        >
          {t(`task.tab.${tab}`)}
          {tab === 'changes' && changedFiles != null && (
            <>
              {' '}
              <span className="ml-0.5 font-normal tabular-nums text-text-secondary">{changedFiles}</span>
            </>
          )}
        </button>
      ))}
    </div>
  )
}
