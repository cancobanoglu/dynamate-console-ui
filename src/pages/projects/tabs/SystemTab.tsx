import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Network, Radar } from 'lucide-react'
import { dependenciesApi, systemApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { SystemMap } from '../../../components/system-map/SystemMap'
import { SystemFindings } from '../../../components/findings/SystemFindings'
import { StaleScanBanner } from '../../../components/evidence/StaleScanBanner'
import { ScanProgressPanel } from '../../../components/system-map/ScanProgressPanel'
import { cn } from '../../../lib/utils'
import type { SystemEntity } from '../../../types'

const PAGE_SIZE = 25

export function SystemTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [inventoryFilter, setInventoryFilter] = useState('')
  const [page, setPage] = useState(0)
  const [group, setGroup] = useState('com.rapidfin')
  const [artifact, setArtifact] = useState('')
  const [transitive, setTransitive] = useState(false)

  const { data: current } = useQuery({
    queryKey: ['system', projectId, 'current'],
    queryFn: () => systemApi.current(projectId),
    // Polled hard while a scan is running so the phase and the repository count
    // move, and slowly when nothing is happening.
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

  const consumersQuery = useQuery({
    queryKey: ['deps', projectId, group, artifact, transitive],
    queryFn: () => dependenciesApi.consumers(projectId, { group, artifact, transitive }),
    enabled: Boolean(artifact),
  })

  // Traverses the graph from whatever the inventory filter names, so the two
  // are one search rather than a box that quietly drives a different panel.
  const searchQuery = useQuery({
    queryKey: ['system-query', projectId, inventoryFilter],
    queryFn: () => systemApi.query(projectId, { query: inventoryFilter, max_depth: 2 }),
    enabled: inventoryFilter.trim().length > 1,
  })

  const entities = useMemo(() => current?.entities ?? [], [current])
  const snapshot = current?.snapshot

  // The table used to render entities.slice(0, 80) with no filtering and no
  // indication, so on this snapshot 257 of 337 rows silently never appeared.
  const filtered = useMemo(() => {
    const needle = inventoryFilter.trim().toLowerCase()
    if (!needle) return entities
    return entities.filter((e) =>
      [e.name, e.qualified_name, e.kind, e.path]
        .some((field) => (field ?? '').toLowerCase().includes(needle))
    )
  }, [entities, inventoryFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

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
        title="System map"
        description="Immutable Maven/BOM graph for this software system, drawn from the published snapshot"
        actions={
          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] text-text-muted sm:inline">
              {current?.status ?? 'never_scanned'} · {current?.entity_count ?? 0} entities ·{' '}
              {current?.relationship_count ?? 0} relationships
            </span>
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
        <SystemMap projectId={projectId} />
      </TabSection>

      <TabSection
        title="Findings"
        description="What the scan found inconsistent — read from files, not judged"
      >
        <SystemFindings projectId={projectId} />
      </TabSection>

      <TabSection
        title="Inventory"
        description="Every entity in the published snapshot"
        actions={
          <span className="text-[12px] text-text-muted">
            {filtered.length === entities.length
              ? `${entities.length} entities`
              : `${filtered.length} of ${entities.length} entities`}
          </span>
        }
      >
        {entities.length === 0 ? (
          <EmptyState icon={Network} title="No system entities yet" description="Run a scan after attaching Maven repositories" />
        ) : (
          <div className="space-y-2">
            <input
              className="input"
              placeholder="Filter by name, coordinate, kind or path…"
              value={inventoryFilter}
              onChange={(event) => {
                setInventoryFilter(event.target.value)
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
                  Rows {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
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

      {searchQuery.data?.nodes && (
        <TabSection title="Query results">
          <ul className="space-y-1 text-[13px]">
            {searchQuery.data.nodes.map((node: SystemEntity) => (
              <li key={node.id}>{node.name} · {node.kind}</li>
            ))}
          </ul>
        </TabSection>
      )}

      <TabSection title="Who uses this?" description="Deterministic consumers of a Maven GAV">
        <div className="mb-3 flex flex-wrap gap-2">
          <input className="input max-w-[180px]" placeholder="groupId" value={group} onChange={(e) => setGroup(e.target.value)} />
          <input className="input max-w-[180px]" placeholder="artifactId" value={artifact} onChange={(e) => setArtifact(e.target.value)} />
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={transitive} onChange={(e) => setTransitive(e.target.checked)} />
            Transitive
          </label>
        </div>
        {!artifact ? (
          <p className="text-[13px] text-text-muted">Enter a group and artifact to list consumers.</p>
        ) : consumersQuery.isLoading ? (
          <p className="text-[13px] text-text-muted">Resolving consumers…</p>
        ) : consumersQuery.isError ? (
          <p className="text-[13px] text-amber-700">
            No published snapshot to query yet — run a scan first.
          </p>
        ) : (consumersQuery.data?.nodes?.length ?? 0) === 0 ? (
          <p className="text-[13px] text-text-muted">
            Nothing in the current snapshot depends on{' '}
            <span className="font-mono">{group}:{artifact}</span>.
          </p>
        ) : (
          <ul className="space-y-1 text-[13px]">
            {consumersQuery.data.nodes.map((node: SystemEntity) => (
              <li key={node.id} className="flex items-center gap-2">
                <EvidenceBadge value="FACT" />
                {node.name} <span className="text-text-muted">depth {node.depth}</span>
              </li>
            ))}
          </ul>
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
            className={cn('text-[12px] font-medium text-accent')}
          >
            Repo
          </Link>
        )}
      </td>
    </tr>
  )
}
