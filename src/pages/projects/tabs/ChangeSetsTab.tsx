import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { GitPullRequest, Layers, Link2, Target } from 'lucide-react'
import { changeSetsApi, workItemsApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { SectionPrerequisites } from '../../../components/evidence/SectionPrerequisites'
import { cn } from '../../../lib/utils'
import type { ChangeSet } from '../../../types'
import { useT } from '../../../i18n/context'

/**
 * What is changing across repositories.
 *
 * The screen used to open with a form asking a person to name a change set and
 * tick repositories, which is why it held nothing: knowing which repositories a
 * change touches is the work, and Impact already does it. A change set is now
 * made from an impact report, and this lists what exists.
 */
export function ChangeSetsTab({ projectId }: { projectId: string }) {
  const [importKey, setImportKey] = useState('')
  const queryClientForImport = useQueryClient()
  const importItem = useMutation({
    mutationFn: (key: string) => workItemsApi.importFromTracker(projectId, key),
    onSuccess: (item) => {
      setImportKey('')
      queryClientForImport.invalidateQueries({ queryKey: ['change-sets', projectId] })
      toast.success(t('workItems.imported', { key: item.external_id }))
    },
    // The backend's sentence says what to configure; swallowing it into a
    // generic toast would hide the one actionable part.
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Import failed'),
  })

  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['change-sets', projectId],
    queryFn: () => changeSetsApi.list(projectId),
  })

  const items = data?.items ?? []

  const t = useT()
  return (
    <div className="space-y-4">
      <SectionPrerequisites projectId={projectId} />

      <TabSection
        title={t('changeSets.title')}
        description={t('changeSets.subtitle')}
      >
      {/* §8: the lifecycle begins with a key. Typing it here fetches the work
          item from the tracker and adopts every change already carrying it. */}
      <form
        className="mb-4 flex gap-2"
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
          className="btn btn-secondary"
          disabled={!importKey.trim() || importItem.isPending}
        >
          {importItem.isPending ? t('workItems.importing') : t('workItems.import')}
        </button>
      </form>

        {isLoading ? (
          <p className="py-8 text-center text-[13px] text-text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Layers}
            title={t('changeSets.none.title')}
            description="Trace a change on the Impact screen and press “Create change plan” — it knows which repositories are involved and in what order."
            action={{
              label: 'Go to Impact',
              onClick: () => {
                window.location.href = `/projects/${projectId}/impact`
              },
            }}
          />
        ) : (
          <ul className="space-y-2">
            {items.map((changeSet) => (
              <ChangeSetRow
                key={changeSet.id}
                changeSet={changeSet}
                onLinked={() =>
                  queryClient.invalidateQueries({ queryKey: ['change-sets', projectId] })
                }
              />
            ))}
          </ul>
        )}
      </TabSection>
    </div>
  )
}

function ChangeSetRow({
  changeSet,
  onLinked,
}: {
  changeSet: ChangeSet
  onLinked: () => void
}) {
  const link = useMutation({
    mutationFn: () => changeSetsApi.linkPullRequests(changeSet.id),
    onSuccess: (result) => {
      onLinked()
      const extra = result.additional.length
      toast.success(
        `Linked ${result.linked} of ${result.matched} pull requests` +
          (extra ? ` · ${extra} more open on other branches` : '')
      )
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Could not link pull requests'),
  })

  const items = changeSet.items ?? []
  const linked = items.filter((item) => item.pull_request_id).length

  const t = useT()
  return (
    <li className="rounded-lg border border-border px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {changeSet.work_item_ref && (
          <span className="font-mono text-[13px] font-semibold text-text-primary">
            {changeSet.work_item_ref}
          </span>
        )}
        <Link
          to={`/change-sets/${changeSet.id}`}
          className="text-[13.5px] font-medium text-text-primary hover:text-accent"
        >
          {changeSet.title}
        </Link>
        <span
          className={cn(
            'rounded-full border px-2 py-0.5 text-[10.5px] uppercase tracking-wide',
            changeSet.status === 'blocked'
              ? 'border-amber-300 bg-amber-50 text-amber-800'
              : 'border-border bg-surface-muted text-text-secondary'
          )}
        >
          {changeSet.status}
        </span>
        {changeSet.stale && (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10.5px] text-amber-800">
            snapshot moved on
          </span>
        )}
        <EvidenceBadge value="FACT" />

        {changeSet.work_item_ref && (
          <button
            className="btn btn-secondary btn-sm ml-auto"
            onClick={() => link.mutate()}
            disabled={link.isPending}
            title={t('changeSets.findPrs')}
          >
            <Link2 size={12} />
            {link.isPending ? 'Linking…' : 'Link pull requests'}
          </button>
        )}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[12px] text-text-muted">
        <span className="inline-flex items-center gap-1">
          <Target size={11} />
          {items.length} repositor{items.length === 1 ? 'y' : 'ies'}
        </span>
        <span className="inline-flex items-center gap-1">
          <GitPullRequest size={11} />
          {linked} linked pull request{linked === 1 ? '' : 's'}
        </span>
        {(changeSet.steps?.length ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1">
            <Layers size={11} />
            {changeSet.steps!.length} step plan
          </span>
        )}
      </div>
    </li>
  )
}
