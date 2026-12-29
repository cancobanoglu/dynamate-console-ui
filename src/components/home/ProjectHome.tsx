import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Bot,
  Layers,
  Network,
  Radar,
  Rocket,
  ShieldAlert,
  CircleCheck,
  CircleQuestionMark,
} from 'lucide-react'
import { toast } from 'sonner'
import { homeApi, systemApi } from '../../lib/api'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { ProjectHome as ProjectHomeData } from '../../types'
import { Tag } from '../ui/Tag'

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
  const t = useT()
  const { data, isLoading } = useQuery({
    queryKey: ['home', projectId],
    queryFn: () => homeApi.get(projectId),
    refetchInterval: 30_000,
  })

  if (isLoading) {
    return <p className="py-10 text-center text-base text-text-secondary">{t('home.loading')}</p>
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
          title={t('home.system')}
          question={t('home.system.q')}
          footer={
            data.system.scanned_at
              ? t('home.scannedAt', { when: new Date(data.system.scanned_at).toLocaleString() })
              : t('home.neverScanned')
          }
        >
          <Stats
            items={[
              { label: t('home.stat.repositories'), value: data.system.repositories, to: `/projects/${projectId}/repositories` },
              { label: t('home.stat.services'), value: data.system.services, to: `/projects/${projectId}/services` },
              { label: t('home.stat.entities'), value: data.system.entities, to: `/projects/${projectId}/architecture` },
              { label: t('home.stat.relationships'), value: data.system.relationships },
            ]}
          />
        </Block>

        <Block
          icon={Layers}
          title={t('home.changes')}
          question={t('home.changes.q')}
          footer={
            <Link to={`/projects/${projectId}/pull-requests`} className="text-accent">
              {t('home.prsLiveElsewhere')}
            </Link>
          }
        >
          <Stats
            items={[
              { label: t('home.stat.activeChanges'), value: data.changes.active, to: `/projects/${projectId}/change-sets` },
              { label: t('home.stat.linkedPrs'), value: data.changes.linked_pull_requests },
              { label: t('home.stat.runningTasks'), value: data.attention.running_tasks, to: `/projects/${projectId}/tasks` },
            ]}
          />
          {data.changes.pipeline && Object.keys(data.changes.pipeline).length > 0 && (
            <PipelineBar pipeline={data.changes.pipeline} />
          )}
          {data.changes.recent.length > 0 && (
            <ul className="mt-3 space-y-1">
              {data.changes.recent.map((change) => (
                <li key={change.id} className="flex items-center gap-2">
                  {change.work_item_ref && (
                    <span className="font-mono font-medium text-text-primary">
                      {change.work_item_ref}
                    </span>
                  )}
                  <Link to={`/change-sets/${change.id}`} className="min-w-0 flex-1 truncate text-text-secondary hover:text-accent">
                    {change.title}
                  </Link>
                  <span className="text-xs text-text-muted">{t('home.repositoriesChanged', { count: change.repositories })}</span>
                  {change.stale && (
                    <span className="text-xs text-warning-fg">{t('home.snapshotMoved')}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block icon={Rocket} title={t('home.delivery')} question={t('home.delivery.q')}>
          <ul className="space-y-2">
            {data.delivery.environments.map((environment) => (
              <li key={environment.label}>
               <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/projects/${projectId}/environments`}
                  className="min-w-0 font-bold text-text-primary hover:text-accent"
                >
                  {environment.label}
                </Link>
                <span className="text-sm text-text-secondary">{t('home.env.services', { count: environment.services })}</span>
                {environment.drifted > 0 && (
                  <span className="text-sm text-warning-fg" title="Running a commit on the branch the scan reads, but not the one it read">
                    {t('home.env.otherCommits', { count: environment.drifted })}
                  </span>
                )}
                {/* Not a warning. The scan reads one branch per repository, and
                    this environment is built from another one, so there is
                    nothing to compare rather than something wrong. The branch is
                    named only when it explains the whole environment — one
                    unresolvable service among twenty-two is a different story. */}
                {environment.not_read > 0 && (
                  <span className="text-sm text-text-secondary">
                    {t('home.env.notRead', { count: environment.not_read })}
                    {environment.not_read === environment.services && environment.branches.length === 1
                      ? ` (${t('home.env.builtFrom', { branch: environment.branches[0] })})`
                      : ''}
                  </span>
                )}
                {environment.bom_versions.length > 1 && (
                  // One environment running many BOM versions is not obviously
                  // wrong, but it is worth knowing before anyone says "test is
                  // on 0.1.x".
                  <span className="text-sm text-text-secondary">{t('home.env.bomVersions', { count: environment.bom_versions.length })}</span>
                )}
               </div>
               <EnvHealthBar environment={environment} />
              </li>
            ))}
          </ul>
          {data.delivery.releases.length > 0 && (
            <ul className="mt-3 space-y-1">
              {data.delivery.releases.map((release) => (
                <li key={release.id} className="flex flex-wrap items-center gap-2">
                  <Link to={`/projects/${projectId}/releases`} className="font-bold text-text-primary hover:text-accent">
                    {release.name}
                  </Link>
                  {release.candidate && (
                    <span className="font-mono text-sm text-text-secondary">{release.candidate}</span>
                  )}
                  <ReadinessChip status={release.status} risk={release.risk} />
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block
          icon={Bot}
          title={t('home.automation')}
          question={t('home.automation.q')}
          footer={
            <Link to={`/projects/${projectId}/tasks`} className="text-accent">
              {t('home.everyRun')}
            </Link>
          }
        >
          <Stats
            items={[
              { label: t('home.stat.runsCompleted'), value: data.automation.completed },
              { label: t('home.stat.failed'), value: data.automation.failed },
              { label: t('home.stat.runningNow'), value: data.automation.active },
            ]}
          />
          {data.automation.avg_duration_seconds != null && (
            <p className="mt-2 text-sm text-text-secondary">
              Average run {formatDuration(data.automation.avg_duration_seconds)}
              {data.automation.total > 0 && ` · ${data.automation.total} in the last 14 days`}
            </p>
          )}
          <Activity daily={data.automation.daily} />
        </Block>

        <Block icon={AlertTriangle} title={t('home.attention')} question={t('home.attention.q')}>
          {data.attention.findings.length === 0 && blockers.length === 0 ? (
            <p className="text-base text-text-secondary">{t('home.attention.clear')}</p>
          ) : (
            <ul className="space-y-1">
              {data.attention.findings.map((finding) => (
                <li key={finding.kind} className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full',
                      finding.severity === 'high'
                        ? 'bg-status-failed'
                        : finding.severity === 'medium'
                          ? 'bg-status-waiting'
                          : 'bg-text-muted'
                    )}
                  />
                  <Link to={`/projects/${projectId}/findings`} className="min-w-0 flex-1 truncate text-text-secondary hover:text-accent">
                    {finding.title}
                  </Link>
                  <span className="font-mono text-sm text-text-secondary">{finding.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </div>

      <p className="text-sm text-text-secondary">
        <EvidenceBadge value="FACT" /> {t('home.factNote')}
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

  const t = useT()
  return (
    <div className="rounded-lg border border-border bg-surface px-6 py-10 text-center">
      <Radar size={20} className="mx-auto mb-3 text-text-muted" />
      <h2 className="text-text-primary">{t('home.neverRead.title')}</h2>
      <p className="mx-auto mt-1 max-w-md text-text-secondary">
        {repositories > 0
          ? t('home.neverRead.withRepos', { count: repositories })
          : t('home.neverRead.withoutRepos')}
      </p>
      {repositories > 0 && (
        <button
          onClick={() => scan.mutate()}
          disabled={scan.isPending}
          className="btn btn-primary mt-4"
        >
          {scan.isPending ? t('home.neverRead.scanning') : t('home.neverRead.scan')}
        </button>
      )}
      {repositories === 0 && (
        <Link
          to={`/projects/${projectId}/repositories`}
          className="btn btn-secondary mt-4"
        >
          {t('home.neverRead.addRepos')}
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

  const t = useT()
  return (
    <div className="note note-warning">
      <ShieldAlert size={16} className="mt-0.5 flex-shrink-0" />
      <div className="min-w-0">
        {blocker && (
          <p>
            <Link to={`/projects/${projectId}/releases`} className="font-bold underline">
              {blocker.release}
            </Link>{' '}
            {t('home.notReady', {
              release: '',
              reason:
                blocker.status === 'UNKNOWN' ? t('home.notEnoughEvidence') : t('home.blocked'),
              risk: blocker.risk,
            })}
          </p>
        )}
        {high && (
          <p>
            <Link to={`/projects/${projectId}/findings`} className="font-bold underline">
              {high.title}
            </Link>{' '}
            — {t('home.highFinding', { count: high.count })}
          </p>
        )}
        <p className="mt-0.5 text-sm">
          {t('home.policyNote')}
        </p>
      </div>
    </div>
  )
}

/** Fourteen days of runs, as bars. Nothing to read when nothing ran. */
/**
 * The console's status colours: green (aligned), amber (drifted) and gray (not
 * read: absence of knowledge should read as gray). Green and amber are close
 * for a colour-blind reader, so the bar never speaks alone: the segments have
 * gaps between them and the counts are always beside it as text.
 */
const ENV_STATUS = [
  { key: 'aligned', color: 'var(--color-status-done)', labelKey: 'home.env.aligned' },
  { key: 'drifted', color: 'var(--color-status-waiting)', labelKey: 'home.env.drifted.short' },
  { key: 'not_read', color: 'var(--color-status-pending)', labelKey: 'home.env.notRead.short' },
] as const

function EnvHealthBar({
  environment,
}: {
  environment: ProjectHomeData['delivery']['environments'][number]
}) {
  const aligned = Math.max(0, environment.services - environment.drifted - environment.not_read)
  const values: Record<string, number> = {
    aligned,
    drifted: environment.drifted,
    not_read: environment.not_read,
  }
  const total = Math.max(1, environment.services)
  return (
    <div className="mt-1 flex h-[7px] w-full max-w-md gap-[2px]" aria-hidden>
      {ENV_STATUS.filter((slot) => values[slot.key] > 0).map((slot) => (
        <div
          key={slot.key}
          className="h-full rounded-[3px]"
          style={{ width: `${(values[slot.key] / total) * 100}%`, background: slot.color }}
        />
      ))}
    </div>
  )
}

/** Sequential emerald, light→dark along the road — magnitude over an ordered
 * dimension, one hue, monotonic lightness. Phase names are direct labels. */
const PHASE_ORDER = [
  { key: 'planning', color: '#a7f3d0' },
  { key: 'development', color: '#6ee7b7' },
  { key: 'dev', color: '#34d399' },
  { key: 'mainline', color: '#10b981' },
  { key: 'test', color: '#059669' },
  { key: 'release', color: '#047857' },
  { key: 'customer', color: '#065f46' },
] as const

function PipelineBar({ pipeline }: { pipeline: Record<string, number> }) {
  const t = useT()
  const present = PHASE_ORDER.filter((phase) => (pipeline[phase.key] ?? 0) > 0)
  const total = present.reduce((sum, phase) => sum + (pipeline[phase.key] ?? 0), 0)
  if (!total) return null
  return (
    <div className="mt-3">
      <p className="mb-1 font-semibold text-xs text-text-secondary">
        {t('home.pipeline')}
      </p>
      <div className="flex h-[14px] w-full gap-[2px]">
        {present.map((phase) => (
          <div
            key={phase.key}
            className="h-full rounded-[4px]"
            style={{
              width: `${((pipeline[phase.key] ?? 0) / total) * 100}%`,
              background: phase.color,
              minWidth: 22,
            }}
            title={`${t(`change.phase.${phase.key}` as Parameters<typeof t>[0])}: ${pipeline[phase.key]}`}
          />
        ))}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
        {present.map((phase) => (
          <span key={phase.key} className="inline-flex items-center gap-1 text-xs text-text-secondary">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: phase.color }} />
            {t(`change.phase.${phase.key}` as Parameters<typeof t>[0])}
            <span className="font-bold tabular-nums text-text-primary">{pipeline[phase.key]}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

function Activity({ daily }: { daily: ProjectHomeData['automation']['daily'] }) {
  const t = useT()
  const [hover, setHover] = useState<{ date: string; done: number; failed: number } | null>(null)
  const peak = Math.max(1, ...daily.map((d) => d.done + d.failed))
  if (daily.every((d) => d.done + d.failed === 0)) return null
  return (
    <div className="mt-3">
      <div className="flex h-11 items-end gap-[2px]">
        {daily.map((day) => (
          <div
            key={day.date}
            className="flex h-full flex-1 cursor-default flex-col justify-end rounded-t-[3px] hover:bg-surface-muted"
            onMouseEnter={() => setHover(day)}
            onMouseLeave={() => setHover(null)}
          >
            {day.failed > 0 && (
              <div
                className="w-full rounded-t-[3px] bg-status-failed"
                style={{ height: `${(day.failed / peak) * 36}px`, minHeight: 2 }}
              />
            )}
            <div
              className={cn('w-full bg-accent', day.failed === 0 && 'rounded-t-[3px]')}
              style={{ height: `${(day.done / peak) * 36}px`, minHeight: day.done ? 2 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex items-center gap-3 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-[2px] bg-accent" /> {t('home.activity.done')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-[2px] bg-status-failed" /> {t('home.activity.failed')}
        </span>
        <span className="ml-auto font-mono">
          {hover ? `${hover.date}: ${hover.done} ✓ · ${hover.failed} ✗` : '\u00a0'}
        </span>
      </div>
    </div>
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
        <h2 className="flex items-center gap-1.5 text-text-primary">
          <Icon size={16} />
          {title}
        </h2>
        <p className="text-sm text-text-secondary">{question}</p>
      </div>
      {children}
      {footer && <p className="mt-3 text-sm text-text-secondary">{footer}</p>}
    </section>
  )
}

function Stats({ items }: { items: Array<{ label: string; value: number; to?: string }> }) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2">
      {items.map((item) => {
        const body = (
          <>
            <span className="block text-xl font-bold tabular-nums text-text-primary">
              {item.value}
            </span>
            <span className="text-sm text-text-secondary">{item.label}</span>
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
  const { tone, icon: Icon } =
    status === 'PASS'
      ? { tone: 'good' as const, icon: CircleCheck }
      : status === 'UNKNOWN'
        ? { tone: 'quiet' as const, icon: CircleQuestionMark }
        : { tone: 'warning' as const, icon: AlertTriangle }
  return (
    <Tag tone={tone} icon={<Icon size={12} />}>
      {status === 'UNKNOWN' ? 'not enough evidence' : status.toLowerCase()} · risk {risk}
    </Tag>
  )
}
