import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Network, Radar } from 'lucide-react'
import { dependenciesApi, systemApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { SystemMap } from '../../../components/system-map/SystemMap'
import { StaleScanBanner } from '../../../components/evidence/StaleScanBanner'
import { cn } from '../../../lib/utils'
import type { SystemEntity } from '../../../types'

export function SystemTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('com.rapidfin')
  const [artifact, setArtifact] = useState('')
  const [transitive, setTransitive] = useState(false)

  const { data: current, isLoading } = useQuery({
    queryKey: ['system', projectId, 'current'],
    queryFn: () => systemApi.current(projectId),
    refetchInterval: 8000,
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

  const searchQuery = useQuery({
    queryKey: ['system-query', projectId, query],
    queryFn: () => systemApi.query(projectId, { query, max_depth: 2 }),
    enabled: query.trim().length > 1,
  })

  const entities = current?.entities ?? []
  const snapshot = current?.snapshot

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-accent/20 bg-accent-light/40 px-4 py-3">
        <p className="text-[14px] font-semibold text-text-primary">System map</p>
        <p className="mt-0.5 text-[13px] text-text-secondary">
          Immutable Maven/BOM snapshot for this software system. Scan to populate modules, libraries, and evidence-backed relationships.
        </p>
      </div>
      <StaleScanBanner status={current?.status} error={snapshot?.error} />

      <TabSection
        title="System map"
        description="Entities and their relationships, drawn from the published snapshot"
      >
        <SystemMap projectId={projectId} />
      </TabSection>
      <TabSection
        title="System snapshot"
        description="Immutable Maven/BOM graph for this software system"
        actions={
          <button className="btn btn-primary btn-sm" onClick={() => scanMutation.mutate()} disabled={scanMutation.isPending}>
            <Radar size={13} />
            {scanMutation.isPending ? 'Scanning…' : 'Scan now'}
          </button>
        }
      >
        {isLoading ? (
          <p className="text-[13px] text-text-muted">Loading system…</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Status" value={current?.status ?? 'never_scanned'} />
            <Stat label="Entities" value={String(current?.entity_count ?? 0)} />
            <Stat label="Relationships" value={String(current?.relationship_count ?? 0)} />
          </div>
        )}
      </TabSection>

      <TabSection title="Inventory" description="Searchable modules, services, libraries, and BOMs">
        {entities.length === 0 ? (
          <EmptyState icon={Network} title="No system entities yet" description="Run a scan after attaching Maven repositories" />
        ) : (
          <div className="space-y-2">
            <input
              className="input"
              placeholder="Search snapshot…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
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
                  {entities.slice(0, 80).map((entity) => (
                    <EntityRow key={entity.id} entity={entity} projectId={projectId} />
                  ))}
                </tbody>
              </table>
            </div>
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg/50 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-text-muted">{label}</p>
      <p className="text-[14px] font-semibold text-text-primary">{value}</p>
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
