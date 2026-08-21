import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, CheckCircle2, ExternalLink, XCircle } from 'lucide-react'
import { changeSetsApi } from '../../lib/api'
import { PageHeader } from '../../components/ui/PageHeader'
import { TabSection } from '../../components/ui/TabSection'
import { EvidenceList } from '../../components/evidence/EvidenceList'
import { EvidenceBadge } from '../../components/evidence/EvidenceBadge'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { ChangeLifecycle, LifecycleTimelineEntry } from '../../types'

/**
 * One change, with its whole lifecycle around it.
 *
 * This screen used to show the plan — repositories and order — and answering
 * "where does NB-2305 actually stand" meant walking the PR, environment and
 * release screens and assembling the answer by hand. The brief calls that the
 * product's central failure (§54), and this page is its fix: state, work item,
 * development, CI and timeline in one place.
 */
export function ChangeSetDetail() {
  const t = useT()
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ['change-set', id],
    queryFn: () => changeSetsApi.get(id!),
    enabled: !!id,
  })
  const approve = useMutation({
    mutationFn: () => changeSetsApi.approve(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success('Change set approved')
    },
    onError: () => toast.error('Cannot approve this plan'),
  })

  if (!data) return <p className="text-[13px] text-text-muted">…</p>

  const ci = data.ci
  const workItem = data.work_item

  return (
    <div>
      <Link to={-1 as never} className="mb-3 inline-flex items-center gap-1 text-[13px] text-text-muted">
        <ArrowLeft size={14} /> Back
      </Link>
      <PageHeader
        title={data.title}
        subtitle={data.objective || ''}
        actions={
          <button
            className="btn btn-primary"
            disabled={data.status === 'blocked' || approve.isPending}
            onClick={() => approve.mutate()}
          >
            {t('change.approve')}
          </button>
        }
      />
      {data.stale && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          {t('change.stale')}
        </div>
      )}

      {data.lifecycle && <LifecycleStrip lifecycle={data.lifecycle} />}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <TabSection title={t('change.repositories')}>
            <ul className="space-y-2 text-[13px]">
              {data.items.map((item) => {
                const build = item.pull_request
                  ? ci?.by_pull_request?.[String(item.pull_request.number)]
                  : undefined
                const devWord = item.pull_request
                  ? data.verifications?.[String(item.pull_request.number)]
                  : undefined
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-text-primary">
                        {item.repository_slug ?? item.repository_id}
                      </span>
                      {item.pull_request && (
                        <a
                          href={item.pull_request.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 font-mono text-[12px] text-accent"
                        >
                          !{item.pull_request.number} → {item.pull_request.target_branch}
                        </a>
                      )}
                      {/* The CI verdict beside the pull request it judges — a
                          reviewer should not have to open Azure to learn
                          whether the thing compiles. */}
                      {build?.status === 'succeeded' && (
                        <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-green-700">
                          <CheckCircle2 size={11} /> CI
                        </span>
                      )}
                      {build?.status === 'failed' && (
                        <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-red-700">
                          <XCircle size={11} /> CI
                        </span>
                      )}
                      {devWord && (
                        <span
                          className={cn(
                            'ml-2 inline-flex items-center gap-1 text-[11px]',
                            devWord.effective_status === 'verified'
                              ? 'text-green-700'
                              : devWord.effective_status === 'failed'
                                ? 'text-red-700'
                                : devWord.effective_status === 'stale'
                                  ? 'text-amber-700'
                                  : 'text-text-muted'
                          )}
                          title={t('change.dev.title', { sha: devWord.sha.slice(0, 10) })}
                        >
                          {devWord.effective_status === 'verified' ? (
                            <CheckCircle2 size={11} />
                          ) : devWord.effective_status === 'failed' ? (
                            <XCircle size={11} />
                          ) : null}
                          DEV
                        </span>
                      )}
                    </div>
                    <span className="whitespace-nowrap text-text-muted">
                      {item.status}
                      {item.pinned_sha ? ` · ${item.pinned_sha.slice(0, 10)}` : ''}
                    </span>
                  </li>
                )
              })}
            </ul>
            {ci && !ci.available && (
              <p className="mt-2 text-[11.5px] text-text-muted">
                {t('change.ci.unavailable', { reason: ci.reason ?? '—' })}
              </p>
            )}
          </TabSection>

          <TabSection title={t('change.dependencyOrder')}>
            <ol className="space-y-3">
              {data.steps.map((step) => (
                <li key={step.step_index} className="rounded-lg border border-border px-3 py-2">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="text-[12px] text-text-muted">
                      {t('change.step', { n: step.step_index + 1 })}
                    </span>
                    <span className="font-medium">{step.title}</span>
                    <EvidenceBadge value="FACT" />
                  </div>
                  <p className="text-[13px] text-text-secondary">{step.reason}</p>
                  <div className="mt-2">
                    <EvidenceList items={step.evidence} />
                  </div>
                </li>
              ))}
            </ol>
          </TabSection>
        </div>

        <div className="space-y-4">
          <TabSection title={t('change.workItem')}>
            {workItem ? (
              <div className="space-y-1.5 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-text-primary">
                    {workItem.external_id}
                  </span>
                  <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[10.5px] text-text-secondary">
                    {workItem.provider}
                  </span>
                  {workItem.status && (
                    <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[10.5px] text-text-secondary">
                      {workItem.status}
                    </span>
                  )}
                </div>
                <p className="text-text-primary">{workItem.title}</p>
                {workItem.description && (
                  <p className="whitespace-pre-wrap text-[12.5px] text-text-secondary">
                    {workItem.description}
                  </p>
                )}
                {workItem.assignee && (
                  <p className="text-[12px] text-text-muted">{workItem.assignee}</p>
                )}
                {workItem.url && (
                  <a
                    href={workItem.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] text-accent underline decoration-dotted underline-offset-2"
                  >
                    <ExternalLink size={11} /> {workItem.external_id}
                  </a>
                )}
              </div>
            ) : (
              <p className="text-[12.5px] text-text-muted">{t('change.workItem.none')}</p>
            )}
          </TabSection>

          {data.timeline && data.timeline.length > 0 && (
            <TabSection title={t('change.timeline')}>
              <Timeline entries={data.timeline} />
            </TabSection>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * The lifecycle, drawn as the road it is.
 *
 * Reached states are solid; the ones with no evidence source yet are greyed
 * with the phase that will light them — the machine stopping at "merged" must
 * read as "we cannot see past here yet", never as "the lifecycle ends here".
 */
function LifecycleStrip({ lifecycle }: { lifecycle: ChangeLifecycle }) {
  const t = useT()
  const reachedStates = new Set(lifecycle.reached.map((step) => step.state))
  const road: Array<{ state: string; phase?: string | null }> =
    lifecycle.road?.map((stop) => ({
      state: stop.state,
      phase: stop.observable ? undefined : stop.phase,
    })) ?? [
      ...['draft', 'analyzed', 'planned', 'in_development', 'pr_open', 'merged'].map((state) => ({
        state,
      })),
      ...lifecycle.not_yet_observable.map((entry) => ({ state: entry.state, phase: entry.arrives })),
    ]
  const stateLabel = (state: string) =>
    t(`change.state.${state}` as Parameters<typeof t>[0])

  return (
    <div className="mb-4 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-text-muted">
          {t('change.lifecycle')}
        </span>
        <span className="rounded-full border border-accent/30 bg-accent-light px-2 py-0.5 text-[11.5px] font-semibold text-accent">
          {stateLabel(lifecycle.state)}
        </span>
        <EvidenceBadge value="POLICY" />
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {road.map((stop, index) => {
          const reached = reachedStates.has(stop.state)
          const current = stop.state === lifecycle.state
          return (
            <span key={stop.state} className="flex items-center gap-1">
              {index > 0 && <span className="text-[10px] text-text-muted">→</span>}
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 text-[10.5px]',
                  current
                    ? 'bg-accent font-semibold text-white'
                    : reached
                      ? 'bg-accent-light text-accent'
                      : 'bg-surface-muted text-text-muted'
                )}
                title={stop.phase ? t('change.arrives', { phase: stop.phase }) : undefined}
              >
                {stateLabel(stop.state)}
              </span>
            </span>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] text-text-muted">{t('change.lifecycle.note')}</p>
    </div>
  )
}

/** §55: what happened, in order, with the original timestamps. */
function Timeline({ entries }: { entries: LifecycleTimelineEntry[] }) {
  const t = useT()
  return (
    <ol className="space-y-2">
      {entries.map((entry, index) => {
        const evidence = entry.evidence as { number?: number; title?: string; url?: string }
        return (
          <li key={`${entry.kind}-${index}`} className="flex gap-2.5 text-[12.5px]">
            <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent" />
            <div className="min-w-0">
              <span className="font-medium text-text-primary">
                {t(`change.event.${entry.kind}` as Parameters<typeof t>[0])}
              </span>
              {evidence.number && (
                <a
                  href={evidence.url ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-1.5 font-mono text-[11.5px] text-accent"
                >
                  !{evidence.number}
                </a>
              )}
              <span className="ml-1.5 font-mono text-[11px] text-text-muted">
                {new Date(entry.occurred_at).toLocaleString()}
              </span>
              {entry.actor && (
                <span className="ml-1.5 text-[11px] text-text-muted">· {entry.actor}</span>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
