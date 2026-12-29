import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  HelpCircle,
  Layers,
  Loader2,
  Rocket,
  ShieldAlert,
  XCircle,
  TriangleAlert,
} from 'lucide-react'
import { livePullRequestsApi } from '../../lib/api'
import { TabSection } from '../../components/ui/TabSection'
import { EvidenceBadge } from '../../components/evidence/EvidenceBadge'
import { useState } from 'react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { MergeGate, PullRequestDetail, VerificationRecord } from '../../types'
import { Tag } from '../../components/ui/Tag'

/**
 * One pull request, with the system around it.
 *
 * The list could say what is in flight; nothing could say what any of it meant.
 * Deciding whether to merge meant opening the provider for the diff, the build
 * page for whether it compiles, the map for what depends on it and the
 * environments screen for what is running. This answers all four at once.
 *
 * Evidence classes stay apart: what the graph and the build report are FACT,
 * what the rule engine concludes is POLICY, and an agent's reading is neither.
 */
export function PullRequestDetailPage() {
  const t = useT()
  const [confirmReview, setConfirmReview] = useState(false)
  const { projectId, number } = useParams<{ projectId: string; number: string }>()
  const queryClient = useQueryClient()
  const prNumber = Number(number)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['pull-request-detail', projectId, prNumber],
    queryFn: () => livePullRequestsApi.detail(projectId!, prNumber),
    retry: false,
  })

  const review = useMutation({
    mutationFn: () => livePullRequestsApi.review(projectId!, data!.pull_request),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['pull-request-detail', projectId, prNumber] })
      toast.success(`Review queued — ${result.changed_files} changed files, evidence attached`)
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? 'Could not start the review'),
  })

  if (isLoading) {
    return (
      <div className="flex flex-col items-center gap-3 p-12" aria-busy="true">
        <Loader2 size={22} className="animate-spin text-accent" />
        <p className="text-base text-text-secondary">Reading the pull request from the provider…</p>
      </div>
    )
  }
  if (isError || !data) {
    return (
      <div className="p-8 text-center">
        <p className="text-base text-text-secondary">
          {(error as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
            'This pull request could not be read.'}
        </p>
        <Link to={`/projects/${projectId}/pull-requests`} className="mt-2 inline-block text-base text-accent">
          Back to pull requests
        </Link>
      </div>
    )
  }

  const pr = data.pull_request
  const impact = data.impact
  const policy = data.policy

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div>
        <Link to={`/projects/${projectId}/pull-requests`} className="text-sm text-text-secondary hover:text-accent">
          ← Pull requests
        </Link>
        <h1 className="mt-1 text-text-primary">
          <span className="font-mono text-text-secondary">!{pr.number}</span> {pr.title}
        </h1>
        <p className="mt-0.5 font-mono text-sm text-text-secondary">
          {pr.repository_slug ?? pr.repository_name} · {pr.source_branch} → {pr.target_branch} · {pr.author}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CiBadge build={data.ci_build} />
        {data.merge_gate && <GateChip gate={data.merge_gate} />}
        {policy?.risk && (
          <Tag
            tone={policy.risk === 'HIGH' ? 'bad' : policy.risk === 'MEDIUM' ? 'warning' : 'quiet'}
            icon={<ShieldAlert size={12} />}
          >
            risk {policy.risk}
          </Tag>
        )}
        {pr.merge_status && pr.merge_status !== 'succeeded' && (
          <Tag tone="warning" icon={<TriangleAlert size={12} />}>
            {pr.merge_status}
          </Tag>
        )}
        {data.change_set ? (
          <Link
            to={`/change-sets/${data.change_set.id}`}
            className="hover:underline"
          >
            <Tag icon={<Layers size={12} />}>{data.change_set.work_item_ref ?? data.change_set.title}</Tag>
          </Link>
        ) : (
          <Tag>
            no change set
          </Tag>
        )}
        <button className="btn btn-secondary btn-sm" onClick={() => setConfirmReview(true)} disabled={review.isPending}>
          <Bot size={12} />
          {review.isPending ? 'Queuing…' : data.review_task ? 'Review again' : 'Review'}
        </button>
        <ConfirmDialog
          open={confirmReview}
          body={t('confirm.review.body', { n: String(pr.number) })}
          busy={review.isPending}
          onConfirm={() => {
            setConfirmReview(false)
            review.mutate()
          }}
          onCancel={() => setConfirmReview(false)}
        />
        {pr.web_url && (
          <a href={pr.web_url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-accent">
            <ExternalLink size={11} />
            Open on Azure DevOps
          </a>
        )}
      </div>

      {data.review_task && (
        <div className="rounded-lg border border-border bg-surface px-3 py-2.5">
          <Link to={`/tasks/${data.review_task.id}`} className="font-bold text-accent">
            {data.review_task.title}
          </Link>
          <span className="ml-2 text-sm text-text-secondary">{data.review_task.status}</span>
        </div>
      )}

      {data.merge_gate && <MergeGatePanel gate={data.merge_gate} />}

      <VerificationPanel projectId={projectId!} number={prNumber} verifications={data.verifications ?? []} />

      <TabSection title="What this changes" description="Mapped from the changed files onto the published snapshot">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-text-secondary">
          <span><span className="font-mono text-text-primary">{data.changed_files.length}</span> files</span>
          <span><span className="font-mono text-text-primary">{impact?.primary?.length ?? 0}</span> components</span>
          <span><span className="font-mono text-text-primary">{impact?.direct_consumers?.length ?? 0}</span> direct consumers</span>
          <span><span className="font-mono text-text-primary">{impact?.transitive_consumers?.length ?? 0}</span> transitive</span>
          <EvidenceBadge value="FACT" />
        </div>

        <ChipList label="Components" items={(impact?.primary ?? []).map((e) => String(e.name))} accent />
        <ChipList label="Direct consumers" items={(impact?.direct_consumers ?? []).map((e) => String(e.name))} />
        {(impact?.applications?.length ?? 0) > 0 && (
          <ChipList label="Deployables" items={(impact!.applications ?? []).map((a) => String(a.name))} />
        )}

        {data.changed_files.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-text-secondary">Changed files</summary>
            <ul className="mt-1.5 space-y-0.5">
              {data.changed_files.map((file) => (
                <li key={file} className="flex items-center gap-1.5 font-mono text-sm text-text-secondary">
                  <FileCode2 size={10} />
                  {file}
                </li>
              ))}
            </ul>
          </details>
        )}

        {impact?.coverage_note && (
          <p className="mt-3 rounded border border-border bg-surface-muted px-2.5 py-2 text-sm text-text-secondary">
            {impact.coverage_note}
          </p>
        )}
      </TabSection>

      {(impact?.environments?.length ?? 0) > 0 && (
        <TabSection
          title="Environments running the affected code"
          description="A reviewer who knows uat is running this reads the diff differently"
        >
          <ul className="space-y-1">
            {(impact!.environments ?? []).map((environment, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2 rounded border border-border bg-bg px-2.5 py-1.5 text-sm">
                <Rocket size={11} className="text-text-muted" />
                <span className="font-bold text-text-primary">{String(environment.release)}</span>
                <span className="text-text-secondary">{String(environment.service_key)}</span>
                <span className="font-mono text-sm text-text-secondary">{String(environment.image ?? 'unknown')}</span>
                {environment.in_current_snapshot === false && (
                  <span className="text-xs text-warning-fg">running a commit this snapshot did not scan</span>
                )}
              </li>
            ))}
          </ul>
        </TabSection>
      )}

      {policy && (
        <TabSection title="Policy" description="Rule engine, not a judgement call">
          <div className="space-y-2">
            {(policy.blockers ?? []).map((blocker, index) => (
              <p key={index} className="flex items-start gap-1.5 text-warning-fg">
                <ShieldAlert size={14} className="mt-[3px] flex-shrink-0" />
                {blocker.message}
              </p>
            ))}
            {(policy.signals ?? []).length > 0 && (
              <p className="text-sm text-text-secondary">{(policy.signals ?? []).join(' · ')}</p>
            )}
            {policy.ai_may_approve === false && (
              <p className="text-sm text-text-secondary">
                Policy reserves sign-off on this change for a person.
              </p>
            )}
          </div>
        </TabSection>
      )}
    </div>
  )
}

function CiBadge({ build }: { build: PullRequestDetail['ci_build'] }) {
  // "unknown" and "failed" mean very different things to someone deciding
  // whether to merge, so they never share a colour.
  const style = build.verified
    ? { tone: 'good' as const, icon: CheckCircle2, label: 'Build passed' }
    : build.status === 'unknown'
      ? { tone: 'quiet' as const, icon: HelpCircle, label: 'No build found' }
      : { tone: 'bad' as const, icon: XCircle, label: `Build ${build.status}` }
  const Icon = style.icon
  const content = (
    <Tag tone={style.tone} icon={<Icon size={12} />} title={build.detail ?? build.definition}>
      {style.label}
    </Tag>
  )
  return build.url ? (
    <a href={build.url} target="_blank" rel="noopener noreferrer">{content}</a>
  ) : (
    content
  )
}

function GateChip({ gate }: { gate: MergeGate }) {
  const t = useT()
  const ready = gate.verdict === 'READY'
  return (
    <Tag
      tone={ready ? 'good' : 'warning'}
      icon={ready ? <CheckCircle2 size={12} /> : <ShieldAlert size={12} />}
      title={gate.reasons.join(' · ') || gate.note}
    >
      {ready ? t('pr.gate.ready') : t('pr.gate.notReady')}
    </Tag>
  )
}

/**
 * §22 as a panel: the verdict, then every item with its own evidence class.
 *
 * Three states, three looks — a failed check and a check that never ran are
 * different answers, and painting them alike would make missing evidence read
 * as either safety or danger, both wrongly.
 */
function MergeGatePanel({ gate }: { gate: MergeGate }) {
  const t = useT()
  const itemLabel = (key: string) => t(`pr.gate.item.${key}` as Parameters<typeof t>[0])
  return (
    <TabSection
      title={t('pr.gate.title')}
      description={t('pr.gate.description')}
      actions={<EvidenceBadge value="POLICY" />}
    >
      <ul className="grid gap-1 sm:grid-cols-2">
        {gate.items.map((item) => (
          <li
            key={item.key}
            className="flex items-start gap-2 rounded border border-border px-2.5 py-1.5 text-sm"
          >
            {item.status === 'pass' ? (
              <CheckCircle2 size={13} className="mt-0.5 flex-shrink-0 text-good-fg" />
            ) : item.status === 'fail' ? (
              <XCircle size={13} className="mt-0.5 flex-shrink-0 text-bad-fg" />
            ) : (
              <HelpCircle size={13} className="mt-0.5 flex-shrink-0 text-text-muted" />
            )}
            <div className="min-w-0">
              <span className="font-bold text-text-primary">{itemLabel(item.key)}</span>
              {!item.required && (
                <span className="ml-1.5 text-xs text-text-muted">{t('pr.gate.advisory')}</span>
              )}
              <p className="text-sm text-text-secondary">{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </TabSection>
  )
}

/**
 * DEV verification, bound to the commit it was about (§19).
 *
 * The buttons record a claim about the pull request's *current* head — push a
 * new commit and every claim below goes stale on its own, with no one having
 * to remember to revoke anything. That mechanic, not the list, is the feature.
 */
function VerificationPanel({
  projectId,
  number,
  verifications,
}: {
  projectId: string
  number: number
  verifications: VerificationRecord[]
}) {
  const t = useT()
  const queryClient = useQueryClient()
  const record = useMutation({
    mutationFn: (status: string) =>
      livePullRequestsApi.recordVerification(projectId, number, { status }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['pull-request-detail', projectId, number] })
      toast.success(t('pr.verification.recorded', { sha: result.sha.slice(0, 10) }))
    },
    onError: (err: { response?: { data?: { detail?: string } } }) =>
      toast.error(err?.response?.data?.detail ?? t('pr.verification.error')),
  })

  const statusLabel = (value: string) =>
    t(`pr.verification.status.${value}` as Parameters<typeof t>[0])

  return (
    <TabSection title={t('pr.verification.title')} description={t('pr.verification.description')}>
      {verifications.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('pr.verification.none')}</p>
      ) : (
        <ul className="space-y-1.5">
          {verifications.map((row) => (
            <li
              key={row.id}
              className={cn(
                'flex flex-wrap items-center gap-2 rounded border border-border px-2.5 py-1.5 text-sm',
                row.stale && 'opacity-70'
              )}
            >
              <VerificationTag row={row} label={statusLabel(row.effective_status)} />
              <span className="font-mono text-sm text-text-secondary">{row.sha.slice(0, 10)}</span>
              <span className="text-text-secondary">{row.environment}</span>
              {row.stale && (
                <span className="text-xs text-warning-fg">{t('pr.verification.staleNote')}</span>
              )}
              {row.verified_by && <span className="text-xs text-text-muted">· {row.verified_by}</span>}
              {row.updated_at && (
                <span className="ml-auto font-mono text-sm text-text-secondary">
                  {new Date(row.updated_at).toLocaleString()}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button className="btn btn-secondary btn-sm" disabled={record.isPending} onClick={() => record.mutate('deployed')}>
          {t('pr.verification.markDeployed')}
        </button>
        <button className="btn btn-secondary btn-sm" disabled={record.isPending} onClick={() => record.mutate('smoke_passed')}>
          {t('pr.verification.markSmoke')}
        </button>
        <button className="btn btn-secondary btn-sm" disabled={record.isPending} onClick={() => record.mutate('verified')}>
          <CheckCircle2 size={12} />
          {t('pr.verification.markVerified')}
        </button>
        <button className="btn btn-secondary btn-sm" disabled={record.isPending} onClick={() => record.mutate('failed')}>
          <XCircle size={12} />
          {t('pr.verification.markFailed')}
        </button>
      </div>
    </TabSection>
  )
}

function VerificationTag({ row, label }: { row: VerificationRecord; label: string }) {
  if (row.stale) return <Tag tone="warning" icon={<TriangleAlert size={12} />}>{label}</Tag>
  if (row.status === 'verified') return <Tag tone="good" icon={<CheckCircle2 size={12} />}>{label}</Tag>
  if (row.status === 'failed') return <Tag tone="bad" icon={<XCircle size={12} />}>{label}</Tag>
  return <Tag>{label}</Tag>
}

function ChipList({ label, items, accent }: { label: string; items: string[]; accent?: boolean }) {
  if (items.length === 0) return null
  return (
    <div className="mt-3">
      <p className="mb-1 font-semibold text-xs text-text-secondary">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <span
            key={item}
            className={cn(
              'rounded border px-1.5 py-0.5 font-mono text-sm',
              accent ? 'border-accent/40 bg-accent-light text-accent' : 'border-border bg-bg text-text-secondary'
            )}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}
