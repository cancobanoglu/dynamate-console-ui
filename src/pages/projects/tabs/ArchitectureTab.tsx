import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Network, Radar, Share2, Table2 } from 'lucide-react'
import { systemApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { SystemMap } from '../../../components/system-map/SystemMap'
import { StaleScanBanner } from '../../../components/evidence/StaleScanBanner'
import { ScanProgressPanel } from '../../../components/system-map/ScanProgressPanel'
import { cn } from '../../../lib/utils'
import type { SystemEntity } from '../../../types'
import { useT } from '../../../i18n/context'

const PAGE_SIZE = 25

/**
 * How the components are connected — one screen, two ways of looking at it.
 *
 * The graph and the table are the same snapshot: one is visual and one is
 * searchable, and neither is a different subject. They used to sit on one page
 * as separate panels alongside three more, which is why nobody could tell what
 * the page was for.
 *
 * Two panels that lived here are gone. "Query results" was the inventory filter
 * rendering a second time, and "Who uses this?" asked a narrower version of what
 * Impact now answers with the checkout list and affected environments attached.
 */
type View = 'graph' | 'table'

export function ArchitectureTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [view, setView] = useState<View>('graph')
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)

  const { data: current } = useQuery({
    queryKey: ['system', projectId, 'current'],
    queryFn: () => systemApi.current(projectId),
    refetchInterval: (query) => (query.state.data?.active_scan ? 2000 : 15000),
  })

  const scanMutation = useMutation({
    mutationFn: () => systemApi.createScan(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system', projectId] })
      toast.success('System scan queued')
    },
    onError: () => toast.error('Failed to start scan'),
  })

  const entities = useMemo(() => current?.entities ?? [], [current])
  const snapshot = current?.snapshot

  const filtered = useMemo(() => {
    const needle = filter.trim().toLowerCase()
    if (!needle) return entities
    return entities.filter((e) =>
      [e.name, e.qualified_name, e.kind, e.path].some((field) =>
        (field ?? '').toLowerCase().includes(needle)
      )
    )
  }, [entities, filter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const t = useT()
  return (
    <div className="space-y-4">
      <StaleScanBanner status={current?.status} error={snapshot?.error} />
      {current?.active_scan && <ScanProgressPanel scan={current.active_scan} />}
      {(current?.abandoned_scans?.length ?? 0) > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          {current!.abandoned_scans!.length} scan
          {current!.abandoned_scans!.length === 1 ? '' : 's'} were left unfinished — queued but
          never picked up, most likely by a worker that restarted. They are not blocking a new
          scan.
        </p>
      )}

      <TabSection
        title={t('architecture.title')}
        description="How the components of this system are connected, from the published snapshot"
        actions={
          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] text-text-muted sm:inline">
              {current?.entity_count ?? 0} entities · {current?.relationship_count ?? 0} relationships
            </span>
            <div className="flex items-center rounded-md border border-border p-0.5">
              {(
                [
                  { key: 'graph', label: 'Graph', icon: Share2 },
                  { key: 'table', label: 'Table', icon: Table2 },
                ] as const
              ).map((option) => (
                <button
                  key={option.key}
                  className={cn(
                    'flex items-center gap-1.5 rounded px-2 py-1 text-[12px] transition-colors',
                    view === option.key
                      ? 'bg-accent-light font-medium text-accent'
                      : 'text-text-secondary hover:text-text-primary'
                  )}
                  onClick={() => setView(option.key)}
                  aria-pressed={view === option.key}
                >
                  <option.icon size={12} />
                  {option.label}
                </button>
              ))}
            </div>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => scanMutation.mutate()}
              disabled={scanMutation.isPending || Boolean(current?.active_scan)}
            >
              <Radar size={13} />
              {current?.active_scan ? 'Scanning…' : scanMutation.isPending ? 'Queuing…' : 'Scan now'}
            </button>
          </div>
        }
      >
        {view === 'graph' ? (
          <SystemMap projectId={projectId} />
        ) : entities.length === 0 ? (
          <EmptyState
            icon={Network}
            title={t('architecture.none.title')}
            description={t('architecture.none.description')}
          />
        ) : (
          <div className="space-y-2">
            <input
              className="input"
              placeholder={t('architecture.filter')}
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value)
                setPage(0)
              }}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wide text-text-muted">
                  <tr>
                    <th className="py-2">Name</th>
                    <th>Kind</th>
                    <th>Coordinate</th>
                    <th>Path</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((entity) => (
                    <EntityRow key={entity.id} entity={entity} projectId={projectId} />
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length === 0 && (
              <p className="py-6 text-center text-[13px] text-text-muted">
                No entity matches that filter.
              </p>
            )}
            {pageCount > 1 && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-[12px] text-text-muted">
                  Rows {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of{' '}
                  {filtered.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </button>
                  <span className="text-[12px] text-text-muted">
                    {page + 1} / {pageCount}
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page >= pageCount - 1}
                    onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </TabSection>
    </div>
  )
}

function EntityRow({ entity, projectId }: { entity: SystemEntity; projectId: string }) {
  return (
    <tr className="border-t border-border">
      <td className="py-2 font-medium text-text-primary">{entity.name}</td>
      <td className="text-text-secondary">{entity.kind}</td>
      <td className="font-mono text-[12px] text-text-muted">{entity.qualified_name}</td>
      <td className="text-[12px] text-text-muted">{entity.path}</td>
      <td>
        {entity.repository_id && (
          <Link
            to={`/projects/${projectId}/repositories/${entity.repository_id}`}
            className="text-[12px] font-medium text-accent"
          >
            Repo
          </Link>
        )}
      </td>
    </tr>
  )
}
