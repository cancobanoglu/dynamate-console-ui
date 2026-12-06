import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useState } from 'react'
import { ArrowLeft, Bot, CheckCircle2, ExternalLink, HelpCircle, Link2, Radar, Rocket, XCircle } from 'lucide-react'
import { changeSetsApi, checkpointsApi } from '../../lib/api'
import { PageHeader } from '../../components/ui/PageHeader'
import { TabSection } from '../../components/ui/TabSection'
import { EvidenceBadge } from '../../components/evidence/EvidenceBadge'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type {
  ChangeLifecycle,
  DevObservationReport,
  LifecycleTimelineEntry,
  ReadyForDevState,
} from '../../types'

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
  const [observation, setObservation] = useState<DevObservationReport | null>(null)
  const [confirmStart, setConfirmStart] = useState<{ id: string; slug: string } | null>(null)
  const [confirmChain, setConfirmChain] = useState(false)
  const [confirmRfd, setConfirmRfd] = useState(false)
  const observe = useMutation({
    mutationFn: (environment: string) => changeSetsApi.observe(id!, environment),
    onSuccess: (report) => {
      setObservation(report)
      // Direct hits may have written observer verifications; the strip and
      // the DEV chips read from the change payload, so refetch it.
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      const total = report.transitive?.items.length ?? 0
      const yes = report.transitive?.items.filter((i) => i.includes_change === true).length ?? 0
      if (total > 0) toast.success(t('change.observe.summary', { yes: String(yes), total: String(total) }))
      else if (report.recorded > 0) toast.success(t('change.observe.recorded', { n: String(report.recorded) }))
      else toast.info(t('change.observe.empty'))
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('change.observe.error')),
  })
  const readyForDev = useMutation({
    mutationFn: () => changeSetsApi.readyForDev(id!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['change-set', id] }),
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('change.rfd.error')),
  })
  const answerCheckpoint = useMutation({
    mutationFn: ({ checkpointId, answer }: { checkpointId: string; answer: string }) =>
      checkpointsApi.answer(checkpointId, answer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success(t('change.rfd.answered'))
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('change.rfd.error')),
  })
  const linkPrs = useMutation({
    mutationFn: () => changeSetsApi.linkPullRequests(id!),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success(`Linked ${result.linked} of ${result.matched} pull requests`)
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? 'Could not link pull requests'),
  })
  const orchestrate = useMutation({
    mutationFn: () => changeSetsApi.startOrchestration(id!),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success(
        t('change.orchestrate.started', { agent: result.agent, n: String(result.order.length) })
      )
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('change.orchestrate.error')),
  })
  const startDevelopment = useMutation({
    mutationFn: (itemId: string) => changeSetsApi.startDevelopment(id!, itemId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success(t('change.item.started', { agent: result.agent }))
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('change.item.startError')),
  })
  const verifyOnEnv = useMutation({
    mutationFn: (body: { environment: string; status: string }) =>
      changeSetsApi.verify(id!, body),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success(t('change.verify.recorded', { n: String(result.recorded) }))
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('change.verify.error')),
  })
  const verifyOnTest = useMutation({
    mutationFn: (status: string) =>
      changeSetsApi.verify(id!, { environment: 'test', status }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success(t('change.verify.recorded', { n: String(result.recorded) }))
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('change.verify.error')),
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
  const rfd = data.ready_for_dev
  const pendingRfd = rfd?.status === 'waiting_human' && rfd.checkpoint?.status === 'pending'

  return (
    <div>
      <Link to={-1 as never} className="mb-3 inline-flex items-center gap-1 text-[13px] text-text-muted">
        <ArrowLeft size={14} /> Back
      </Link>
      <PageHeader
        title={data.title}
        subtitle={data.objective || ''}
        actions={
          <div className="flex items-center gap-2">
            {data.items.length > 1 && data.items.some((item) => !item.task_id) && (
              <button
                className="btn btn-secondary"
                disabled={orchestrate.isPending}
                onClick={() => setConfirmChain(true)}
              >
                <Bot size={13} />
                {t('change.orchestrate')}
              </button>
            )}
            {data.ready_for_dev?.status !== 'waiting_human' && (
              <button
                className="btn btn-secondary"
                disabled={readyForDev.isPending}
                title={t('change.rfd.tip')}
                onClick={() => readyForDev.mutate()}
              >
                <Rocket size={13} />
                {readyForDev.isPending ? t('change.rfd.requesting') : t('change.rfd')}
              </button>
            )}
            <button
              className="btn btn-primary"
              disabled={data.status === 'blocked' || approve.isPending}
              title={t('change.approve.tip')}
              onClick={() => approve.mutate()}
            >
              {t('change.approve')}
            </button>
          </div>
        }
      />
      {data.stale && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          {t('change.stale')}
        </div>
      )}

      {data.lifecycle && <LifecycleStrip lifecycle={data.lifecycle} />}

      {/* Decisions never live in a sidebar. Anything waiting on a person
          surfaces here, full width, between the state and the work. */}
      {pendingRfd && rfd?.checkpoint && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Rocket size={14} className="flex-shrink-0 text-amber-700" />
            <span className="text-[13px] font-semibold text-amber-900">
              {t('change.attention.title')}
            </span>
            {rfd.proposal?.class && <EvidenceBadge value={rfd.proposal.class as 'FACT'} />}
          </div>
          <p className="mt-1 text-[12.5px] text-amber-900">{rfd.checkpoint.question}</p>
          {rfd.proposal && rfd.proposal.services.length > 0 && (
            <p className="mt-1 font-mono text-[11px] text-amber-800/80">
              {rfd.proposal.services.map((service) => service.service_key).join(' · ')}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              className="btn btn-primary btn-sm"
              disabled={answerCheckpoint.isPending}
              onClick={() => setConfirmRfd(true)}
            >
              <Rocket size={12} />
              {t('change.rfd.approve')}
            </button>
            <button
              className="btn btn-secondary btn-sm"
              disabled={answerCheckpoint.isPending}
              onClick={() =>
                answerCheckpoint.mutate({ checkpointId: rfd.checkpoint!.id, answer: 'decline' })
              }
            >
              {t('change.rfd.decline')}
            </button>
          </div>
          <ConfirmDialog
            open={confirmRfd}
            body={t('confirm.rfd.body', { n: String(rfd.proposal?.services.length ?? 0) })}
            busy={answerCheckpoint.isPending}
            onConfirm={() => {
              setConfirmRfd(false)
              answerCheckpoint.mutate({ checkpointId: rfd.checkpoint!.id, answer: 'approve' })
            }}
            onCancel={() => setConfirmRfd(false)}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmChain}
        body={t('change.orchestrate.confirm', {
          n: String(data.items.length),
          order: data.items
            .map((item) => item.repository_slug ?? '')
            .filter(Boolean)
            .join(' \u2192 '),
        })}
        busy={orchestrate.isPending}
        onConfirm={() => {
          setConfirmChain(false)
          orchestrate.mutate()
        }}
        onCancel={() => setConfirmChain(false)}
      />

      <ConfirmDialog
        open={confirmStart !== null}
        body={t('confirm.startAgent.body', { repo: confirmStart?.slug ?? '' })}
        busy={startDevelopment.isPending}
        onConfirm={() => {
          if (confirmStart) startDevelopment.mutate(confirmStart.id)
          setConfirmStart(null)
        }}
        onCancel={() => setConfirmStart(null)}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <TabSection
            title={t('change.repositories')}
            actions={
              <div className="flex gap-1.5">
                {data.work_item_ref && (
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={linkPrs.isPending}
                    title={t('changeSets.findPrs')}
                    onClick={() => linkPrs.mutate()}
                  >
                    <Link2 size={12} />
                    {linkPrs.isPending ? '…' : 'Link PRs'}
                  </button>
                )}
                {(['dev', 'test', 'uat'] as const).map((environment) => (
                  <button
                    key={environment}
                    className="btn btn-secondary btn-sm"
                    disabled={observe.isPending}
                    title={t('change.observe.tip', { env: environment.toUpperCase() })}
                    onClick={() => observe.mutate(environment)}
                  >
                    <Radar size={12} />
                    {observe.isPending
                      ? t('change.observe.running')
                      : t('change.observe.env', { env: environment.toUpperCase() })}
                  </button>
                ))}
              </div>
            }
          >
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
                    <span className="flex items-center gap-2 whitespace-nowrap text-text-muted">
                      {item.task_id ? (
                        <Link to={`/tasks/${item.task_id}`} className="inline-flex items-center gap-1 text-accent">
                          <Bot size={11} /> {t('change.item.task')}
                        </Link>
                      ) : (
                        <button
                          className="btn btn-secondary btn-sm"
                          disabled={startDevelopment.isPending}
                          onClick={() =>
                            setConfirmStart({
                              id: item.id,
                              slug: item.repository_slug ?? item.repository_id,
                            })
                          }
                        >
                          <Bot size={11} />
                          {t('change.item.startAgent')}
                        </button>
                      )}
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

          {observation && <ObservationPanel report={observation} />}

          {/* One repository has no ordering question; showing "step 1" of a
              one-step sequence is what made this panel read as a riddle. */}
          {data.steps.length > 1 && (
          <TabSection
            title={t('change.dependencyOrder')}
            description={t('change.dependencyOrder.hint')}
          >
            <ol className="space-y-2">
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
                  {/* The evidence is the graph node this position was computed
                      from. It used to render through EvidenceList, which shows
                      citation/excerpt/path — none of which a plan step has —
                      so the user saw an empty box holding a second FACT chip. */}
                  {(step.evidence ?? []).map((entry, index) => {
                    const key = (entry as { stable_key?: string }).stable_key
                    return key ? (
                      <p key={index} className="mt-1 text-[11px] text-text-muted">
                        {t('change.step.evidence')}{' '}
                        <code className="font-mono text-text-secondary">{key}</code>
                      </p>
                    ) : null
                  })}
                </li>
              ))}
            </ol>
          </TabSection>
          )}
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
                {(workItem as { extra?: { reporter?: string; parent?: string } }).extra?.reporter && (
                  <p className="text-[11.5px] italic text-text-muted">
                    {t('workItems.reporter', {
                      name: (workItem as { extra?: { reporter?: string } }).extra!.reporter!,
                    })}
                    {(workItem as { extra?: { parent?: string } }).extra?.parent && (
                      <span className="ml-1.5 font-mono not-italic">
                        ↳ {(workItem as { extra?: { parent?: string } }).extra!.parent}
                      </span>
                    )}
                  </p>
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

          {data.lifecycle?.reached.some((step) => step.state === 'merged') && (
            <TabSection title={t('change.verify.title')}>
              <p className="mb-2 text-[11.5px] text-text-muted">{t('change.verify.note')}</p>
              {/* The row names the environment once; the buttons say only the
                  verb. Repeating "UAT" inside them wrapped the labels onto two
                  lines and made every button a different shape. */}
              <div className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase text-text-muted">TEST</span>
                <button
                  className="btn btn-secondary btn-sm justify-center whitespace-nowrap"
                  disabled={verifyOnTest.isPending}
                  onClick={() => verifyOnTest.mutate('verified')}
                >
                  <CheckCircle2 size={12} />
                  {t('change.verify.row.pass')}
                </button>
                <button
                  className="btn btn-secondary btn-sm justify-center whitespace-nowrap"
                  disabled={verifyOnTest.isPending}
                  onClick={() => verifyOnTest.mutate('failed')}
                >
                  <XCircle size={12} />
                  {t('change.verify.row.fail')}
                </button>
                <span className="text-[11px] font-semibold uppercase text-text-muted">UAT</span>
                <button
                  className="btn btn-secondary btn-sm justify-center whitespace-nowrap"
                  disabled={verifyOnEnv.isPending}
                  onClick={() => verifyOnEnv.mutate({ environment: 'uat', status: 'verified' })}
                >
                  <CheckCircle2 size={12} />
                  {t('change.verify.row.approved')}
                </button>
                <button
                  className="btn btn-secondary btn-sm justify-center whitespace-nowrap"
                  disabled={verifyOnEnv.isPending}
                  onClick={() => verifyOnEnv.mutate({ environment: 'uat', status: 'failed' })}
                >
                  <XCircle size={12} />
                  {t('change.verify.row.fail')}
                </button>
              </div>
            </TabSection>
          )}

          {rfd && !pendingRfd && (rfd.resolution || (rfd.queued?.length ?? 0) > 0 || (rfd.failed?.length ?? 0) > 0) && (
            <ReadyForDevPanel state={rfd} />
          )}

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
 * The lifecycle as a phased rail: seven phases, one dot per state, and the
 * evidence behind each dot one hover away.
 *
 * The flat 18-pill strip was honest but unreadable — finding "where are we"
 * meant scanning every pill. Grouping by phase gives the eye landmarks, and
 * the hover card answers the next question ("since when? on what evidence?")
 * without leaving the page. Greyed dashed dots still name the phase that will
 * make them observable — the rail must never read as ending at "merged".
 */
const RAIL_PHASES: Array<{ key: string; states: string[] }> = [
  { key: 'planning', states: ['draft', 'analyzed', 'planned'] },
  { key: 'development', states: ['in_development', 'pr_open'] },
  { key: 'dev', states: ['ready_for_dev', 'dev_deployed', 'dev_verified'] },
  { key: 'mainline', states: ['ready_for_merge', 'merged'] },
  { key: 'test', states: ['in_test', 'test_passed'] },
  { key: 'release', states: ['in_rc', 'in_uat', 'uat_approved', 'released'] },
  { key: 'customer', states: ['delivered', 'running'] },
]

function LifecycleStrip({ lifecycle }: { lifecycle: ChangeLifecycle }) {
  const t = useT()
  const reachedBy = new Map(lifecycle.reached.map((step) => [step.state, step]))
  const road = lifecycle.road ?? []
  const roadBy = new Map(road.map((stop) => [stop.state, stop]))
  const stateLabel = (state: string) =>
    t(`change.state.${state}` as Parameters<typeof t>[0])
  const currentReached = reachedBy.get(lifecycle.state)

  const phases = RAIL_PHASES.map((phase) => ({
    ...phase,
    stops: phase.states
      .filter((state) => roadBy.has(state))
      .map((state) => {
        const stop = roadBy.get(state)!
        const reached = reachedBy.get(state)
        return {
          state,
          observable: stop.observable,
          phase: stop.phase,
          reached,
          current: state === lifecycle.state,
        }
      }),
  })).filter((phase) => phase.stops.length > 0)

  return (
    <div className="mb-4 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-text-muted">
          {t('change.lifecycle')}
        </span>
        <span className="rounded-full border border-accent/30 bg-accent-light px-2 py-0.5 text-[11.5px] font-semibold text-accent">
          {stateLabel(lifecycle.state)}
        </span>
        <EvidenceBadge value="POLICY" />
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-4">
        {phases.map((phase) => {
          const phaseReached = phase.stops.some((stop) => stop.reached)
          return (
            <div key={phase.key} className="min-w-0">
              <p
                className={cn(
                  'mb-2 text-[10px] font-semibold uppercase tracking-wider',
                  phaseReached ? 'text-text-secondary' : 'text-text-muted/70'
                )}
              >
                {t(`change.phase.${phase.key}` as Parameters<typeof t>[0])}
              </p>
              <div className="flex items-center">
                {phase.stops.map((stop, index) => (
                  <div key={stop.state} className="flex items-center">
                    {index > 0 && (
                      <span
                        className={cn(
                          'h-px w-4',
                          stop.reached ? 'bg-emerald-500/50' : 'bg-border'
                        )}
                      />
                    )}
                    <div className="group relative -m-1.5 flex cursor-default items-center p-1.5">
                      <span
                        className={cn(
                          'block rounded-full transition-transform group-hover:scale-125',
                          stop.current
                            ? 'h-3.5 w-3.5 bg-emerald-500 ring-2 ring-emerald-500/30'
                            : stop.reached
                              ? 'h-2.5 w-2.5 bg-emerald-500'
                              : stop.observable
                                ? 'h-2.5 w-2.5 border-[1.5px] border-border bg-surface'
                                : 'h-2.5 w-2.5 border border-dashed border-border bg-surface-muted opacity-60'
                        )}
                      />
                      {stop.current && (
                        <span className="ml-1.5 whitespace-nowrap rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600">
                          {stateLabel(stop.state)}
                        </span>
                      )}

                      {/* The evidence, one hover away. */}
                      <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-60 -translate-x-1/2 rounded-lg border border-border bg-surface p-2.5 text-left shadow-lg group-hover:block">
                        <p className="text-[12px] font-semibold text-text-primary">
                          {stateLabel(stop.state)}
                          {stop.current && (
                            <span className="ml-1.5 rounded-full bg-accent-light px-1.5 py-0.5 text-[9.5px] font-medium text-accent">
                              {t('change.rail.current')}
                            </span>
                          )}
                        </p>
                        {stop.reached ? (
                          <>
                            {stop.reached.at && (
                              <p className="mt-0.5 font-mono text-[10.5px] text-text-muted">
                                ✓ {new Date(stop.reached.at).toLocaleString()}
                              </p>
                            )}
                            <p className="mt-0.5 text-[11px] text-text-secondary">
                              {stop.reached.evidence}
                            </p>
                          </>
                        ) : stop.observable ? (
                          <p className="mt-0.5 text-[11px] text-text-muted">
                            {t('change.rail.noEvidence')}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-text-muted">
                            {t('change.rail.notObservable', { phase: stop.phase ?? '?' })}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <p className="mt-4 text-[11px] text-text-muted">
        {currentReached?.evidence && (
          <span className="mr-2 text-text-secondary">
            {stateLabel(lifecycle.state)} — {currentReached.evidence}
            {currentReached.at && (
              <span className="ml-1 font-mono">
                · {new Date(currentReached.at).toLocaleString()}
              </span>
            )}
          </span>
        )}
        {t('change.lifecycle.note')}
      </p>
    </div>
  )
}

/**
 * Ready for DEV, after the decision: what was queued, what failed, or that it
 * was declined. The pending state lives in the full-width decision strip —
 * an approval waiting inside a sidebar is how it gets missed.
 */
function ReadyForDevPanel({ state }: { state: ReadyForDevState }) {
  const t = useT()
  const proposal = state.proposal

  return (
    <TabSection
      title={t('change.rfd.title')}
      actions={proposal?.class ? <EvidenceBadge value={proposal.class as 'FACT'} /> : undefined}
    >
      {state.resolution === 'declined' && (
        <p className="text-[12px] text-text-muted">{t('change.rfd.declined')}</p>
      )}

      {state.queued && state.queued.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-wide text-text-muted">{t('change.rfd.queued')}</p>
          <ul className="space-y-0.5">
            {state.queued.map((run) => (
              <li key={run.build_id} className="text-[12px]">
                <a href={run.url} target="_blank" rel="noreferrer" className="text-accent">
                  {run.service_key} · build {run.build_id}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {state.failed && state.failed.length > 0 && (
        <div className="mt-1">
          <p className="mb-1 text-[11px] uppercase tracking-wide text-text-muted">{t('change.rfd.failedList')}</p>
          <ul className="space-y-0.5">
            {state.failed.map((f) => (
              <li key={f.service_key} className="text-[12px] text-red-700">
                {f.service_key}: {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}

      {proposal && proposal.services.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-[11.5px] text-text-muted">
            {t('change.rfd.showProposal', { n: String(proposal.services.length) })}
          </summary>
          <ul className="mt-1.5 space-y-1">
            {proposal.services.map((service) => (
              <li key={service.service_key} className="flex flex-wrap items-center gap-2 rounded border border-border px-2.5 py-1.5 text-[12px]">
                <span className="font-medium text-text-primary">{service.service_key}</span>
                <span className="font-mono text-[10.5px] text-text-muted">
                  #{service.definition_id} · {service.source_branch.replace('refs/heads/', '')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </TabSection>
  )
}

/**
 * The observation report, with its two honesty levels kept visibly apart.
 *
 * Direct rows carry FACT — the provider diffed real commits. Consumer rows
 * carry INFERENCE and say so in the badge: build-time ordering is convention,
 * not proof, and drawing them alike would launder a guess into evidence.
 */
function ObservationPanel({ report }: { report: DevObservationReport }) {
  const t = useT()
  const transitive = report.transitive
  const mark = (value: boolean | null) =>
    value === true ? (
      <CheckCircle2 size={12} className="flex-shrink-0 text-green-700" />
    ) : value === false ? (
      <XCircle size={12} className="flex-shrink-0 text-red-700" />
    ) : (
      <HelpCircle size={12} className="flex-shrink-0 text-text-muted" />
    )

  return (
    <TabSection
      title={t('change.observe.titleFor', { env: (report.environment || 'dev').toUpperCase() })}
    >
      {report.direct.length > 0 && (
        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-2">
            <p className="text-[11px] uppercase tracking-wide text-text-muted">
              {t('change.observe.direct')}
            </p>
            <EvidenceBadge value="FACT" />
          </div>
          <ul className="space-y-1">
            {report.direct.map((row, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2 rounded border border-border px-2.5 py-1.5 text-[12px]">
                {mark(row.included)}
                <span className="font-medium text-text-primary">{row.repository ?? row.service_key}</span>
                {row.pull_request && <span className="font-mono text-[11px] text-accent">!{row.pull_request}</span>}
                <span className="text-text-muted">{row.why}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {transitive && transitive.items.length > 0 && (
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <p className="text-[11px] uppercase tracking-wide text-text-muted">
              {t('change.observe.transitive')}
            </p>
            <EvidenceBadge value="INFERENCE" />
            {transitive.anchored_to && transitive.anchored_to.length > 0 && transitive.build_branch && (
              <span className="text-[11px] text-text-muted">
                {t('change.observe.anchor', {
                  n: transitive.anchored_to.join(', !'),
                  branch: transitive.build_branch,
                })}
                {transitive.merged_at && (
                  <span className="ml-1 font-mono">{new Date(transitive.merged_at).toLocaleString()}</span>
                )}
              </span>
            )}
          </div>
          <ul className="space-y-1">
            {transitive.items.map((item) => (
              <li key={item.service_key} className="flex flex-wrap items-center gap-2 rounded border border-border px-2.5 py-1.5 text-[12px]">
                {mark(item.includes_change)}
                <span className="font-medium text-text-primary">{item.service_key}</span>
                {item.build_finished_at && (
                  <span className="font-mono text-[11px] text-text-muted">
                    {new Date(item.build_finished_at).toLocaleString()}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-text-muted" title={item.why}>
                  {item.why}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11.5px] text-text-muted">{transitive.why}</p>
        </div>
      )}

      {report.direct.length === 0 && (!transitive || transitive.items.length === 0) && (
        <p className="text-[12.5px] text-text-muted">{t('change.observe.empty')}</p>
      )}

      {report.unknowns.length > 0 && (
        <ul className="mt-2 space-y-0.5">
          {report.unknowns.map((u, index) => (
            <li key={index} className="text-[11.5px] text-amber-700">
              {u.what}: {u.why}
            </li>
          ))}
        </ul>
      )}
    </TabSection>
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
