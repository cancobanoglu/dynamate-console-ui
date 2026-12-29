import { useEffect, useState } from 'react'
import { ArrowLeft, GitPullRequest, Link2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { cliOption } from '../../domain/runSetup'
import { outcomeOf } from '../../domain/taskOutcome'
import { isOver } from '../../domain/taskProgress'
import { useT } from '../../i18n/context'
import { elapsedClock } from '../../lib/utils'
import type { RunMetrics, Task } from '../../types'
import { TaskActions } from './TaskActions'
import { durationOf, modelOf, tokensOf } from './runWording'

/** What stays in sight whichever section is open: which task, where it stands and what ran it. */
export function TaskHeader({ task }: { task: Task }) {
  const t = useT()
  const { branch, pullRequestUrl } = outcomeOf(task)
  const places = [task.agent?.name, task.project?.name, task.repository?.name].filter(Boolean)
  const retries = task.retry_count ?? 0

  return (
    <header className="flex-shrink-0">
      <Link
        to="/tasks"
        className="mb-2 inline-flex items-center gap-1 text-[13px] text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft size={13} /> {t('task.back')}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-text-primary">{task.title}</h1>
            <StatusBadge status={task.status} />
            {retries > 0 && (
              <span className="text-[12.5px] text-text-secondary">{t('task.retry', { n: retries })}</span>
            )}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-secondary">
            {places.map((place) => (
              <span key={place}>{place}</span>
            ))}
            <span className="font-mono text-[12.5px]">{branch ?? task.branch_from}</span>
            {task.parent_task_id && (
              <Link to={`/tasks/${task.parent_task_id}`} className="inline-flex items-center gap-1 hover:underline">
                <Link2 size={12} />
                {t('task.original')}
              </Link>
            )}
          </p>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2">
          {pullRequestUrl && (
            <a href={pullRequestUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
              <GitPullRequest size={13} />
              {t('task.pullRequest')}
            </a>
          )}
          <TaskActions task={task} />
        </div>
      </div>

      {task.run_metrics ? (
        <RunStrip run={task.run_metrics} />
      ) : (
        !isOver(task) && task.started_at && <Elapsed since={task.started_at} />
      )}
    </header>
  )
}

function RunStrip({ run }: { run: RunMetrics }) {
  const t = useT()
  const facts = [
    cliOption(run.cli).label,
    modelOf(run, t),
    durationOf(run, t),
    run.turns != null && t('task.run.turns', { n: run.turns }),
    tokensOf(run, t),
  ].filter(Boolean)
  return (
    <Strip>
      {facts.map((fact, index) => (
        <span key={index}>{fact}</span>
      ))}
    </Strip>
  )
}

function Elapsed({ since }: { since: string }) {
  const t = useT()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, (now - Date.parse(since)) / 1000)
  return (
    <Strip>
      <span>{t('task.run.elapsed', { time: elapsedClock(seconds) })}</span>
    </Strip>
  )
}

function Strip({ children }: { children: React.ReactNode }) {
  const t = useT()
  return (
    <div
      role="group"
      aria-label={t('task.run')}
      className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] tabular-nums text-text-primary"
    >
      {children}
    </div>
  )
}
