import { NO_GATEWAY, cliOption, endpointLabel } from '../../domain/runSetup'
import { useT } from '../../i18n/context'
import type { ModelEndpoint, RunMetrics, Task } from '../../types'
import { durationOf, modelOf, tokensOf } from './runWording'

interface RunSummaryProps {
  task: Task
  /** The workspace's model endpoints: they name the one a task chose before it has been run. */
  endpoints?: ModelEndpoint[]
}

/**
 * What a task is run with: once its CLI has ended, what really ran it and what that
 * cost; before that, what the task chose for itself, if anything.
 */
export function RunSummary({ task, endpoints }: RunSummaryProps) {
  if (task.run_metrics) return <RunRecord task={task} run={task.run_metrics} />
  if (task.cli || task.model_endpoint_id) return <OwnChoice task={task} endpoints={endpoints} />
  return null
}

function RunRecord({ task, run }: { task: Task; run: RunMetrics }) {
  const t = useT()
  const notReported = t('task.run.notReported')
  return (
    <Facts>
      <Fact
        label={t('task.run.cli')}
        value={cliOption(run.cli).label}
        detail={run.cli_version ?? t('task.run.noVersion')}
        chosenByTask={Boolean(task.cli)}
      />
      <Fact
        label={t('task.run.model')}
        value={modelOf(run, t)}
        detail={run.model_endpoint?.base_url ?? NO_GATEWAY}
        chosenByTask={Boolean(task.model_endpoint_id)}
      />
      <Fact label={t('task.run.ended')} value={t(`task.run.ending.${run.ending}`)} />
      <Fact label={t('task.run.duration')} value={durationOf(run, t) ?? notReported} />
      <Fact label={t('task.run.turnCount')} value={run.turns ?? notReported} />
      <Fact label={t('task.run.tokenCount')} value={tokensOf(run, t) ?? notReported} />
    </Facts>
  )
}

function OwnChoice({ task, endpoints }: RunSummaryProps) {
  const t = useT()
  return (
    <Facts>
      {task.cli && <Fact label={t('task.run.cli')} value={cliOption(task.cli).label} chosenByTask />}
      {task.model_endpoint_id && (
        <Fact
          label={t('task.run.model')}
          value={endpoints ? chosenEndpoint(task.model_endpoint_id, endpoints, t) : t('task.run.ownEndpoint')}
          chosenByTask
        />
      )}
    </Facts>
  )
}

function Facts({ children }: { children: React.ReactNode }) {
  const t = useT()
  return (
    <div>
      <p className="form-label mb-2">{t('task.run')}</p>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </div>
  )
}

function Fact({
  label,
  value,
  detail,
  chosenByTask = false,
}: {
  label: string
  value: React.ReactNode
  detail?: string
  chosenByTask?: boolean
}) {
  const t = useT()
  return (
    <div>
      <div className="mb-0.5 flex flex-wrap items-baseline gap-x-1.5">
        <p className="text-sm text-text-secondary">{label}</p>
        {chosenByTask && <span className="text-xs text-text-muted">{t('task.run.chosen')}</span>}
      </div>
      <p className="text-base text-text-primary">{value}</p>
      {detail && <p className="break-all text-xs text-text-secondary">{detail}</p>}
    </div>
  )
}

function chosenEndpoint(id: string, endpoints: ModelEndpoint[], t: ReturnType<typeof useT>): string {
  const endpoint = endpoints.find((known) => known.id === id)
  return endpoint ? endpointLabel(endpoint) : t('task.run.goneEndpoint')
}
