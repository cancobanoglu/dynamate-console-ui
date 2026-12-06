import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ExternalLink, Layers, RefreshCw, Sparkles } from 'lucide-react'
import { changeSetsApi, workItemsApi } from '../../lib/api'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { TabSection } from '../ui/TabSection'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { SuggestChangeReport, WorkItemSummary } from '../../types'

/**
 * The tracker's cards, flowing in on their own — and the bench where a card
 * becomes a change.
 *
 * Sync polls JIRA (webhooks wait for a public endpoint); cards without a
 * change are candidates. "Suggest" runs the two proposers — words and
 * meaning — and the graph turns survivors into repositories; "Create change"
 * commits to the proposal. The person stays the decider at both steps.
 */
const VISIBLE = 8

/** Tracker statuses that mean "this card is finished" — spelled the ways this
 * shop spells them. A finished card is not a candidate for new work. */
const CLOSED = new Set(['done', "won't fix", 'closed', 'cancelled', 'iptal', 'tamamlandı'])

/** Jira spells "Won\u2019t Fix" with a typographic apostrophe; matching an
 * ASCII set against it silently let every closed card back onto the bench. */
const normalizeStatus = (status: string) => status.toLowerCase().replace(/[\u2018\u2019]/g, "'")

export function WorkItemsPanel({ projectId }: { projectId: string }) {
  const t = useT()
  const queryClient = useQueryClient()
  const [showAll, setShowAll] = useState(false)
  const [importKey, setImportKey] = useState('')

  const { data } = useQuery({
    queryKey: ['work-items', projectId],
    queryFn: () => workItemsApi.list(projectId),
  })

  const sync = useMutation({
    mutationFn: () => workItemsApi.sync(projectId),
    onSuccess: (report) => {
      queryClient.invalidateQueries({ queryKey: ['work-items', projectId] })
      toast.success(
        t('workItems.synced', {
          n: String(report.fetched),
          c: String(report.created),
          u: String(report.updated),
        })
      )
      for (const change of report.status_changes)
        toast.info(`${change.key}: ${change.from ?? '—'} → ${change.to ?? '—'}`)
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('workItems.syncError')),
  })

  const importItem = useMutation({
    mutationFn: (key: string) => workItemsApi.importFromTracker(projectId, key),
    onSuccess: (item) => {
      setImportKey('')
      queryClient.invalidateQueries({ queryKey: ['work-items', projectId] })
      queryClient.invalidateQueries({ queryKey: ['change-sets', projectId] })
      toast.success(t('workItems.imported', { key: item.external_id }))
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Import failed'),
  })

  const items = data?.items ?? []
  // The default view is the bench: open cards with no change yet. All 52
  // synced cards — Done and Won't Fix included — buried the five that matter.
  const candidates = items.filter(
    (item) =>
      (item.change_set_ids ?? []).length === 0 &&
      !CLOSED.has(normalizeStatus(item.status ?? ''))
  )
  const pool = showAll ? items : candidates
  const visible = pool.slice(0, showAll ? items.length : VISIBLE)

  return (
    <TabSection
      title={t('workItems.title')}
      description={t('workItems.subtitle')}
      actions={
        <button
          className="btn btn-secondary btn-sm"
          disabled={sync.isPending}
          onClick={() => sync.mutate()}
        >
          <RefreshCw size={12} className={cn(sync.isPending && 'animate-spin')} />
          {sync.isPending ? t('workItems.syncing') : t('workItems.sync')}
        </button>
      }
    >
      <div className="mb-2 flex gap-1.5">
        <button
          className={cn('rounded-md border px-2 py-0.5 text-[11.5px]', !showAll ? 'border-accent/40 bg-accent-light text-accent' : 'border-border text-text-secondary')}
          onClick={() => setShowAll(false)}
        >
          {t('workItems.candidates', { n: String(candidates.length) })}
        </button>
        <button
          className={cn('rounded-md border px-2 py-0.5 text-[11.5px]', showAll ? 'border-accent/40 bg-accent-light text-accent' : 'border-border text-text-secondary')}
          onClick={() => setShowAll(true)}
        >
          {t('workItems.all', { n: String(items.length) })}
        </button>
      </div>
      {pool.length === 0 ? (
        <p className="text-[12.5px] text-text-muted">{t('workItems.none')}</p>
      ) : (
        <ul className="space-y-1.5">
          {visible.map((item) => (
            <WorkItemRow key={item.id} item={item} projectId={projectId} />
          ))}
        </ul>
      )}

      <form
        className="mt-3 flex gap-2 border-t border-border pt-3"
        onSubmit={(event) => {
          event.preventDefault()
          const key = importKey.trim()
          if (key && !importItem.isPending) importItem.mutate(key)
        }}
      >
        <input
          className="input max-w-xs"
          placeholder={t('workItems.importKey')}
          value={importKey}
          onChange={(event) => setImportKey(event.target.value)}
        />
        <button
          type="submit"
          className="btn btn-secondary btn-sm"
          disabled={!importKey.trim() || importItem.isPending}
        >
          {importItem.isPending ? t('workItems.importing') : t('workItems.import')}
        </button>
      </form>
    </TabSection>
  )
}

function WorkItemRow({ item, projectId }: { item: WorkItemSummary; projectId: string }) {
  const t = useT()
  const [report, setReport] = useState<SuggestChangeReport | null>(null)

  const suggest = useMutation({
    mutationFn: () => workItemsApi.suggestChange(projectId, item.id),
    onSuccess: setReport,
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('workItems.syncError')),
  })

  const linked = item.change_set_ids ?? []

  return (
    <li className="rounded-lg border border-border px-3 py-2">
      <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
        <span className="font-mono font-semibold text-text-primary">{item.external_id}</span>
        {item.status && (
          <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[10.5px] text-text-secondary">
            {item.status}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-text-secondary">{item.title}</span>
        {item.assignee && <span className="text-[11px] text-text-muted">{item.assignee}</span>}
        {item.extra?.parent && (
          <span className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-text-muted" title="parent">
            ↳ {item.extra.parent}
          </span>
        )}
        {item.extra?.reporter && item.extra.reporter !== item.assignee && (
          <span className="text-[10.5px] italic text-text-muted">
            {t('workItems.reporter', { name: item.extra.reporter })}
          </span>
        )}
        {item.url && (
          <a href={item.url} target="_blank" rel="noreferrer" className="text-text-muted hover:text-accent">
            <ExternalLink size={12} />
          </a>
        )}
        {linked.length > 0 ? (
          linked.map((changeId) => (
            <Link
              key={changeId}
              to={`/change-sets/${changeId}`}
              className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-light px-2 py-0.5 text-[11px] text-accent"
            >
              <Layers size={10} /> change
            </Link>
          ))
        ) : (
          <button
            className="btn btn-secondary btn-sm"
            disabled={suggest.isPending}
            onClick={() => (report ? setReport(null) : suggest.mutate())}
          >
            <Sparkles size={11} />
            {suggest.isPending ? t('workItems.suggesting') : t('workItems.suggest')}
          </button>
        )}
      </div>

      {report && (
        <SuggestChangeModal
          item={item}
          report={report}
          projectId={projectId}
          onClose={() => setReport(null)}
        />
      )}
    </li>
  )
}

/**
 * The proposal, as a decision screen rather than a crowded row.
 *
 * Targets come preselected, consumers start unticked, and every chip is a
 * toggle — only the selection becomes the change. The proposer chips carry
 * their scores so a person can see *why* something was suggested before
 * trusting it.
 */
function SuggestChangeModal({
  item,
  report,
  projectId,
  onClose,
}: {
  item: WorkItemSummary
  report: SuggestChangeReport
  projectId: string
  onClose: () => void
}) {
  const t = useT()
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        report.repositories
          .filter((entry) => entry.preselect && entry.repository_id)
          .map((entry) => entry.repository_id as string)
      )
  )

  const create = useMutation({
    mutationFn: () =>
      changeSetsApi.create(projectId, {
        title: `${item.external_id} ${item.title}`.slice(0, 140),
        objective: item.description?.slice(0, 300) ?? undefined,
        work_item_ref: item.external_id,
        repository_ids: [...selected],
        entity_keys: report.resolved_seeds ?? [],
      }),
    onSuccess: (change) => {
      queryClient.invalidateQueries({ queryKey: ['change-sets', projectId] })
      queryClient.invalidateQueries({ queryKey: ['work-items', projectId] })
      toast.success(t('workItems.created', { key: item.external_id }))
      window.location.href = `/change-sets/${change.id}`
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('workItems.createError')),
  })

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const targets = report.repositories.filter((entry) => entry.role !== 'consumer')
  const consumers = report.repositories.filter((entry) => entry.role === 'consumer')

  const chip = (entry: SuggestChangeReport['repositories'][number]) => {
    const id = entry.repository_id
    if (!id) return null
    const active = selected.has(id)
    return (
      <button
        key={id}
        type="button"
        onClick={() => toggle(id)}
        className={cn(
          'rounded-md border px-2 py-1 font-mono text-[11.5px] transition-colors',
          active
            ? 'border-accent bg-accent-light text-accent'
            : 'border-border bg-surface text-text-muted hover:text-text-secondary'
        )}
        title={(entry.proposed_by ?? []).join(' + ') || undefined}
      >
        {active ? '✓ ' : ''}
        {entry.slug}
        {entry.proposed_by && entry.proposed_by.length > 1 && ' ∗'}
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-xl border border-border bg-surface p-4 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-1 flex items-center gap-2">
          <span className="font-mono text-[13px] font-semibold text-text-primary">
            {item.external_id}
          </span>
          <span className="text-[13px] font-medium text-text-primary">
            {t('workItems.modal.title')}
          </span>
        </div>
        <p className="mb-3 truncate text-[12px] text-text-muted">{item.title}</p>

        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <EvidenceBadge value="INFERENCE" />
          {(report.proposals ?? []).slice(0, 6).map((proposal, index) => (
            <span
              key={index}
              className="rounded border border-border bg-bg px-1.5 py-0.5 font-mono text-[10.5px] text-text-secondary"
              title={proposal.source}
            >
              {proposal.source === 'semantic' ? '≈' : '»'} {proposal.value.split(':').pop()}
              {proposal.score != null && ` ${proposal.score.toFixed(2)}`}
            </span>
          ))}
        </div>

        {targets.length === 0 && consumers.length === 0 ? (
          <p className="text-[12.5px] text-text-muted">{t('workItems.noRepos')}</p>
        ) : (
          <>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
              {t('workItems.modal.targets')}
            </p>
            <div className="mb-3 flex flex-wrap gap-1.5">{targets.map(chip)}</div>
            {consumers.length > 0 && (
              <>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                  {t('workItems.modal.consumers')}
                </p>
                <div className="mb-3 flex flex-wrap gap-1.5">{consumers.map(chip)}</div>
              </>
            )}
          </>
        )}

        {report.semantic_note && (
          <p className="mb-2 text-[11px] text-amber-700">{report.semantic_note}</p>
        )}
        <p className="mb-3 text-[11.5px] text-text-muted">{t('workItems.modal.hint')}</p>

        <div className="flex items-center justify-end gap-2">
          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            {t('workItems.modal.cancel')}
          </button>
          <button
            className="btn btn-primary btn-sm"
            disabled={selected.size === 0 || create.isPending}
            title={selected.size === 0 ? t('workItems.modal.none') : undefined}
            onClick={() => create.mutate()}
          >
            <Layers size={11} />
            {create.isPending ? t('workItems.creating') : t('workItems.createChange')}
          </button>
        </div>
      </div>
    </div>
  )
}
