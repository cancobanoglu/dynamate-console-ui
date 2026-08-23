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
  const visible = showAll ? items : items.slice(0, VISIBLE)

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
      {items.length === 0 ? (
        <p className="text-[12.5px] text-text-muted">{t('workItems.none')}</p>
      ) : (
        <ul className="space-y-1.5">
          {visible.map((item) => (
            <WorkItemRow key={item.id} item={item} projectId={projectId} />
          ))}
        </ul>
      )}
      {items.length > VISIBLE && (
        <button
          className="mt-2 text-[12px] text-accent"
          onClick={() => setShowAll((value) => !value)}
        >
          {showAll ? t('workItems.showLess') : t('workItems.showAll', { n: String(items.length) })}
        </button>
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
  const queryClient = useQueryClient()
  const [report, setReport] = useState<SuggestChangeReport | null>(null)

  const suggest = useMutation({
    mutationFn: () => workItemsApi.suggestChange(projectId, item.id),
    onSuccess: setReport,
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('workItems.syncError')),
  })

  const create = useMutation({
    mutationFn: () => {
      const repositories = (report?.repositories ?? [])
        .filter((entry) => entry.repository_id)
        .map((entry) => entry.repository_id as string)
      return changeSetsApi.create(projectId, {
        title: `${item.external_id} ${item.title}`.slice(0, 140),
        objective: item.description?.slice(0, 300) ?? undefined,
        work_item_ref: item.external_id,
        repository_ids: repositories,
        entity_keys: report?.resolved_seeds ?? [],
      })
    },
    onSuccess: (change) => {
      queryClient.invalidateQueries({ queryKey: ['change-sets', projectId] })
      queryClient.invalidateQueries({ queryKey: ['work-items', projectId] })
      setReport(null)
      toast.success(t('workItems.created', { key: item.external_id }))
      window.location.href = `/change-sets/${change.id}`
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('workItems.createError')),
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
        <div className="mt-2 rounded-md border border-border bg-bg px-2.5 py-2">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <EvidenceBadge value="INFERENCE" />
            {(report.proposals ?? []).slice(0, 6).map((proposal, index) => (
              <span
                key={index}
                className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10.5px] text-text-secondary"
                title={proposal.source}
              >
                {proposal.source === 'semantic' ? '≈' : '»'} {proposal.value.split(':').pop()}
                {proposal.score != null && ` ${proposal.score.toFixed(2)}`}
              </span>
            ))}
          </div>
          {report.repositories.length === 0 ? (
            <p className="text-[12px] text-text-muted">{t('workItems.noRepos')}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {report.repositories.map((entry) => (
                <span
                  key={entry.slug ?? entry.repository_id ?? ''}
                  className={cn(
                    'rounded border px-1.5 py-0.5 font-mono text-[11px]',
                    entry.depth === 0
                      ? 'border-accent/40 bg-accent-light text-accent'
                      : 'border-border bg-surface text-text-secondary'
                  )}
                >
                  {entry.slug}
                </span>
              ))}
              <button
                className="btn btn-primary btn-sm ml-auto"
                disabled={create.isPending}
                onClick={() => create.mutate()}
              >
                <Layers size={11} />
                {create.isPending ? t('workItems.creating') : t('workItems.createChange')}
              </button>
            </div>
          )}
          {report.semantic_note && (
            <p className="mt-1.5 text-[11px] text-amber-700">{report.semantic_note}</p>
          )}
        </div>
      )}
    </li>
  )
}
