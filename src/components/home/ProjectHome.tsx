import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Bot, Layers, Network, Radar, Rocket, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { homeApi, systemApi } from '../../lib/api'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { cn } from '../../lib/utils'
import type { ProjectHome as ProjectHomeData } from '../../types'

/**
 * What is happening in this system right now.
 *
 * The overview used to repeat the navigation — panels called Services and Impact
 * under menu entries called Services and Impact — which answered "what screens
 * exist", a question nobody needs a screen for.
 *
 * One request assembles all of it server-side. Open pull requests are absent on
 * purpose: that count means a call out to the provider, and a home page that
 * waits on Azure is a home page nobody keeps open.
 */
export function ProjectHome({ projectId }: { projectId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['home', projectId],
    queryFn: () => homeApi.get(projectId),
    refetchInterval: 30_000,
  })

  if (isLoading) {
    return <p className="py-10 text-center text-[13px] text-text-muted">Reading the system…</p>
  }
  if (!data) return null

  if (data.system.status === 'never_scanned') {
    return <NeverScanned projectId={projectId} repositories={data.system.repositories} />
  }

  const highFindings = data.attention.findings.filter((f) => f.severity === 'high')
  const blockers = data.attention.release_blockers

  return (
    <div className="space-y-4">
      {(highFindings.length > 0 || blockers.length > 0) && (
        <Headline data={data} projectId={projectId} />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Block
          icon={Network}
          title="System"
          question="What is this made of?"
          footer={
            data.system.scanned_at
              ? `Scanned ${new Date(data.system.scanned_at).toLocaleString()}`
              : 'Never scanned'
          }
        >
          <Stats
            items={[
              { label: 'repositories', value: data.system.repositories, to: `/projects/${projectId}/repositories` },
              { label: 'services', value: data.system.services, to: `/projects/${projectId}/services` },
              { label: 'entities', value: data.system.entities, to: `/projects/${projectId}/architecture` },
              { label: 'relationships', value: data.system.relationships },
            ]}
          />
        </Block>

        <Block
          icon={Layers}
          title="Changes"
          question="What is moving?"
          footer={
            <Link to={`/projects/${projectId}/pull-requests`} className="text-accent">
              Open pull requests are read live on their own screen →
            </Link>
          }
        >
          <Stats
            items={[
              { label: 'active changes', value: data.changes.active, to: `/projects/${projectId}/change-sets` },
              { label: 'linked pull requests', value: data.changes.linked_pull_requests },
              { label: 'agent runs going', value: data.attention.running_tasks, to: `/projects/${projectId}/tasks` },
            ]}
          />
          {data.changes.recent.length > 0 && (
            <ul className="mt-3 space-y-1">
              {data.changes.recent.map((change) => (
                <li key={change.id} className="flex items-center gap-2 text-[12.5px]">
                  {change.work_item_ref && (
                    <span className="font-mono font-medium text-text-primary">
                      {change.work_item_ref}
                    </span>
                  )}
                  <Link to={`/change-sets/${change.id}`} className="min-w-0 flex-1 truncate text-text-secondary hover:text-accent">
                    {change.title}
                  </Link>
                  <span className="text-[11px] text-text-muted">{change.repositories} repos</span>
                  {change.stale && (
                    <span className="text-[11px] text-amber-700">snapshot moved</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block icon={Rocket} title="Delivery" question="What is running, and what are we shipping?">
          <ul className="space-y-1">
            {data.delivery.environments.map((environment) => (
              <li key={environment.label} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <Link
                  to={`/projects/${projectId}/environments`}
                  className="min-w-0 font-medium text-text-primary hover:text-accent"
                >
                  {environment.label}
                </Link>
                <span className="text-text-muted">{environment.services} services</span>
                {environment.drifted > 0 && (
                  <span className="text-amber-700" title="Running a commit on the branch the scan reads, but not the one it read">
                    {environment.drifted} on other commits
                  </span>
                )}
                {/* Not a warning. The scan reads one branch per repository, and
                    this environment is built from another one, so there is
                    nothing to compare rather than something wrong. The branch is
                    named only when it explains the whole environment — one
                    unresolvable service among twenty-two is a different story. */}
                {environment.not_read > 0 && (
                  <span className="text-text-muted">
                    {environment.not_read} not read
                    {environment.not_read === environment.services && environment.branches.length === 1
                      ? ` (built from ${environment.branches[0]})`
                      : ''}
                  </span>
                )}
                {environment.bom_versions.length > 1 && (
                  // One environment running many BOM versions is not obviously
                  // wrong, but it is worth knowing before anyone says "test is
                  // on 0.1.x".
                  <span className="text-text-muted">{environment.bom_versions.length} BOM versions</span>
                )}
              </li>
            ))}
          </ul>
          {data.delivery.releases.length > 0 && (
            <ul className="mt-3 space-y-1">
              {data.delivery.releases.map((release) => (
                <li key={release.id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <Link to={`/projects/${projectId}/releases`} className="font-semibold text-text-primary hover:text-accent">
                    {release.name}
                  </Link>
                  {release.candidate && (
                    <span className="font-mono text-[11px] text-text-muted">{release.candidate}</span>
                  )}
                  <ReadinessChip status={release.status} risk={release.risk} />
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block
          icon={Bot}
          title="Automation"
          question="How is the agent work going?"
          footer={
            <Link to={`/projects/${projectId}/tasks`} className="text-accent">
              Every run, with its logs →
            </Link>
          }
        >
          <Stats
            items={[
              { label: 'runs completed', value: data.automation.completed },
              { label: 'failed', value: data.automation.failed },
              { label: 'running now', value: data.automation.active },
            ]}
          />
          {data.automation.avg_duration_seconds != null && (
            <p className="mt-2 text-[12px] text-text-secondary">
              Average run {formatDuration(data.automation.avg_duration_seconds)}
              {data.automation.total > 0 && ` · ${data.automation.total} in the last 14 days`}
            </p>
          )}
          <Activity daily={data.automation.daily} />
          <Savings automation={data.automation} />
        </Block>

        <Block icon={AlertTriangle} title="Attention" question="What is wrong?">
          {data.attention.findings.length === 0 && blockers.length === 0 ? (
            <p className="text-[13px] text-text-muted">Nothing inconsistent found in this snapshot.</p>
          ) : (
            <ul className="space-y-1">
              {data.attention.findings.map((finding) => (
                <li key={finding.kind} className="flex items-center gap-2 text-[12.5px]">
                  <span
                    className={cn(
                      'inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full',
                      finding.severity === 'high'
                        ? 'bg-red-500'
                        : finding.severity === 'medium'
                          ? 'bg-amber-500'
                          : 'bg-text-muted'
                    )}
                  />
                  <Link to={`/projects/${projectId}/findings`} className="min-w-0 flex-1 truncate text-text-secondary hover:text-accent">
                    {finding.title}
                  </Link>
                  <span className="font-mono text-[11px] text-text-muted">{finding.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </div>

      <p className="text-[11.5px] text-text-muted">
        <EvidenceBadge value="FACT" /> Every number here is counted from the published snapshot and
        recorded state — none of it is estimated.
      </p>
    </div>
  )
}

/**
 * Nothing has been read yet, so there is nothing true to say.
 *
 * Every other section on this project depends on a snapshot existing, so the
 * scan action lives here rather than making people find the Architecture tab.
 */
function NeverScanned({ projectId, repositories }: { projectId: string; repositories: number }) {
  const queryClient = useQueryClient()
  const scan = useMutation({
    mutationFn: () => systemApi.createScan(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system', projectId] })
      queryClient.invalidateQueries({ queryKey: ['home', projectId] })
      toast.success('System scan queued')
    },
    onError: () => toast.error('Failed to start scan'),
  })

  return (
    <div className="rounded-lg border border-border bg-surface px-6 py-10 text-center">
      <Radar size={20} className="mx-auto mb-3 text-text-muted" />
      <h3 className="text-[15px] font-semibold text-text-primary">This system has not been read yet</h3>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-text-secondary">
        {repositories > 0
          ? `${repositories} repositories are connected. Scanning reads their build files and configuration and builds the snapshot every other section works from.`
          : 'Connect repositories first — there is nothing to read yet.'}
      </p>
      {repositories > 0 && (
        <button
          onClick={() => scan.mutate()}
          disabled={scan.isPending}
          className="mt-4 rounded-md bg-accent px-4 py-2 text-[13px] font-medium text-white disabled:opacity-60"
        >
          {scan.isPending ? 'Starting…' : 'Scan the system'}
        </button>
      )}
      {repositories === 0 && (
        <Link
          to={`/projects/${projectId}/repositories`}
          className="mt-4 inline-block rounded-md border border-border px-4 py-2 text-[13px] font-medium text-text-primary"
        >
          Add repositories
        </Link>
      )}
    </div>
  )
}

/**
 * The single most pressing thing, said in a sentence.
 *
 * Labelled POLICY rather than an AI insight, because that is what produced it:
 * the rule engine and the findings checks, not a model. The brief asks for an AI
 * line here too; it can join once there is a model to write it, and until then
 * inventing one would be the one thing this page must not do.
 */
function Headline({ data, projectId }: { data: ProjectHomeData; projectId: string }) {
  const blocker = data.attention.release_blockers[0]
  const high = data.attention.findings.find((f) => f.severity === 'high')

  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
      <ShieldAlert size={16} className="mt-0.5 flex-shrink-0 text-amber-700" />
      <div className="min-w-0 text-[13px] text-amber-900">
        {blocker && (
          <p>
            <Link to={`/projects/${projectId}/releases`} className="font-semibold underline">
              {blocker.release}
            </Link>{' '}
            is not ready to go out: {blocker.status === 'UNKNOWN' ? 'not enough evidence' : 'blocked'},
            risk {blocker.risk}.
          </p>
        )}
        {high && (
          <p>
            <Link to={`/projects/${projectId}/findings`} className="font-semibold underline">
              {high.title}
            </Link>{' '}
            — {high.count} of them, and no single repository shows it.
          </p>
        )}
        <p className="mt-0.5 text-[11px] opacity-80">
          Class: POLICY — produced by the rule engine and the findings checks, not by a model.
        </p>
      </div>
    </div>
  )
}

/** Fourteen days of runs, as bars. Nothing to read when nothing ran. */
function Activity({ daily }: { daily: ProjectHomeData['automation']['daily'] }) {
  const peak = Math.max(1, ...daily.map((d) => d.done + d.failed))
  if (daily.every((d) => d.done + d.failed === 0)) return null
  return (
    <div className="mt-3 flex h-10 items-end gap-[3px]" aria-hidden>
      {daily.map((day) => (
        <div
          key={day.date}
          className="flex-1"
          title={`${day.date}: ${day.done} done, ${day.failed} failed`}
        >
          {day.failed > 0 && (
            <div className="w-full bg-red-400" style={{ height: `${(day.failed / peak) * 34}px` }} />
          )}
          <div
            className="w-full bg-accent"
            style={{ height: `${(day.done / peak) * 34}px`, minHeight: day.done ? 2 : 0 }}
          />
        </div>
      ))}
    </div>
  )
}

/**
 * Time and money saved — an assumption, and shown as one.
 *
 * With nothing configured it is the completed-run count times a hard-coded two
 * hours times a default fifty dollars an hour. It sat unlabelled next to counts
 * the platform had actually measured, which is the one thing this product is
 * supposed not to do.
 */
function Savings({ automation }: { automation: ProjectHomeData['automation'] }) {
  const basis = automation.savings_basis
  if (!basis || automation.time_saved_hours == null) return null
  return (
    <p className="mt-2 text-[11.5px] text-text-muted">
      <EvidenceBadge value={basis.class} className="mr-1.5" />
      {automation.time_saved_hours.toFixed(1)}h
      {automation.cost_saved_usd != null && ` · $${automation.cost_saved_usd.toFixed(0)}`} saved
      {basis.assumed ? (
        <>
          {' '}— assuming each run replaces 2 hours of work at $
          {basis.hourly_rate_usd}/h. Nothing here is measured; set a baseline per agent to
          make it mean something.
        </>
      ) : (
        <> at ${basis.hourly_rate_usd}/h, from the configured per-agent baselines.</>
      )}
    </p>
  )
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest ? `${minutes}m ${rest}s` : `${minutes}m`
}

function Block({
  icon: Icon,
  title,
  question,
  footer,
  children,
}: {
  icon: typeof Network
  title: string
  question: string
  footer?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-3">
        <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-text-primary">
          <Icon size={14} />
          {title}
        </h3>
        <p className="text-[12px] text-text-muted">{question}</p>
      </div>
      {children}
      {footer && <p className="mt-3 text-[11.5px] text-text-muted">{footer}</p>}
    </section>
  )
}

function Stats({ items }: { items: Array<{ label: string; value: number; to?: string }> }) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2">
      {items.map((item) => {
        const body = (
          <>
            <span className="block font-mono text-[20px] leading-tight tabular-nums text-text-primary">
              {item.value}
            </span>
            <span className="text-[11.5px] text-text-muted">{item.label}</span>
          </>
        )
        return item.to ? (
          <Link key={item.label} to={item.to} className="group">
            <span className="block group-hover:text-accent">{body}</span>
          </Link>
        ) : (
          <span key={item.label} className="block">
            {body}
          </span>
        )
      })}
    </div>
  )
}

function ReadinessChip({ status, risk }: { status: string; risk: string }) {
  const style =
    status === 'PASS'
      ? 'border-accent/30 bg-accent-light text-accent'
      : status === 'UNKNOWN'
        ? 'border-border bg-surface-muted text-text-muted'
        : 'border-amber-200 bg-amber-50 text-amber-800'
  return (
    <span className={cn('rounded-full border px-2 py-0.5 text-[11px]', style)}>
      {status === 'UNKNOWN' ? 'not enough evidence' : status.toLowerCase()} · risk {risk}
    </span>
  )
}
