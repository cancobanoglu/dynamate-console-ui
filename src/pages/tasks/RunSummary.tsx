import { NO_GATEWAY, cliOption, endpointLabel } from '../../domain/runSetup'
import type { ModelEndpoint, RunEnding, RunMetrics, Task } from '../../types'

interface RunSummaryProps {
  task: Task
  /** The workspace's model endpoints: they name the one a task chose before it has been run. */
  endpoints?: ModelEndpoint[]
}

const ENDINGS: Record<RunEnding, string> = {
  completed: 'Completed',
  failed: 'Failed',
  timed_out: 'Timed out',
  cancelled: 'Stopped: task cancelled',
  setup_failed: 'Setup failed',
  cli_not_installed: 'CLI not installed',
}

const NOT_REPORTED = 'not reported'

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
  return (
    <Facts>
      <Fact
        label="CLI"
        value={cliOption(run.cli).label}
        detail={run.cli_version ?? 'version not recorded'}
        chosenByTask={Boolean(task.cli)}
      />
      <Fact
        label="Model"
        value={modelOf(run)}
        detail={run.model_endpoint?.base_url ?? NO_GATEWAY}
        chosenByTask={Boolean(task.model_endpoint_id)}
      />
      <Fact label="Ended" value={ENDINGS[run.ending]} />
      <Fact
        label="Duration"
        value={run.duration_seconds == null ? NOT_REPORTED : duration(run.duration_seconds)}
      />
      <Fact label="Turns" value={run.turns ?? NOT_REPORTED} />
      <Fact label="Tokens" value={tokens(run)} />
    </Facts>
  )
}

function OwnChoice({ task, endpoints }: RunSummaryProps) {
  return (
    <Facts>
      {task.cli && <Fact label="CLI" value={cliOption(task.cli).label} chosenByTask />}
      {task.model_endpoint_id && (
        <Fact label="Model" value={chosenEndpoint(task.model_endpoint_id, endpoints)} chosenByTask />
      )}
    </Facts>
  )
}

function Facts({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <p className="form-label mb-2">Run</p>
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
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-1.5 mb-0.5">
        <p className="form-label">{label}</p>
        {chosenByTask && <span className="text-[11px] text-text-muted">chosen for this task</span>}
      </div>
      <p className="text-[13px] text-text-secondary">{value}</p>
      {detail && <p className="text-[11px] text-text-muted break-all">{detail}</p>}
    </div>
  )
}

function modelOf(run: RunMetrics): string {
  if (run.model_endpoint) return `${run.model} via ${run.model_endpoint.name}`
  return run.model ?? "The CLI's default model"
}

function chosenEndpoint(id: string, endpoints: ModelEndpoint[] | undefined): string {
  if (!endpoints) return 'Its own model endpoint'
  const endpoint = endpoints.find((known) => known.id === id)
  return endpoint ? endpointLabel(endpoint) : 'A model endpoint that no longer exists'
}

function duration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)} s`
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)} min ${whole % 60} s`
}

function tokens(run: RunMetrics): string {
  if (run.input_tokens == null && run.output_tokens == null) return NOT_REPORTED
  return `${count(run.input_tokens)} in · ${count(run.output_tokens)} out`
}

function count(tokens: number | null): string {
  return tokens == null ? '?' : tokens.toLocaleString('en-US')
}
