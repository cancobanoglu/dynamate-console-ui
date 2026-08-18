import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Rocket } from 'lucide-react'
import { releasesApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'

export function ReleasesTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [candidate, setCandidate] = useState('RC1')
  const [manifest, setManifest] = useState('{\n  "services": {}\n}')

  const { data } = useQuery({
    queryKey: ['releases', projectId],
    queryFn: () => releasesApi.list(projectId),
  })

  const create = useMutation({
    mutationFn: () => {
      let parsed: unknown = manifest
      try {
        parsed = JSON.parse(manifest)
      } catch {
        parsed = manifest
      }
      return releasesApi.create(projectId, { name, candidate, manifest: parsed })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['releases', projectId] })
      toast.success('Release ingested')
      setName('')
    },
    onError: () => toast.error('Failed to ingest release'),
  })

  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <TabSection title="Ingest release manifest" description="Lineage is reconstructed from SHAs, artifacts, and customer delivery evidence">
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <input className="input" placeholder="Release name e.g. 9.22" value={name} onChange={(e) => setName(e.target.value)} />
            <input className="input" placeholder="Candidate" value={candidate} onChange={(e) => setCandidate(e.target.value)} />
          </div>
          <textarea className="input min-h-[140px] font-mono text-[12px]" value={manifest} onChange={(e) => setManifest(e.target.value)} />
          <button className="btn btn-primary btn-sm" disabled={!name || create.isPending} onClick={() => create.mutate()}>
            Ingest manifest
          </button>
        </div>
      </TabSection>
      <TabSection title="Releases">
        {items.length === 0 ? (
          <EmptyState icon={Rocket} title="No releases" description="Ingest a RapidFin-style manifest to build lineage and readiness" />
        ) : (
          <ul className="space-y-2">
            {items.map((release) => (
              <li key={release.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <div>
                  <Link to={`/releases/${release.id}/workspace`} className="font-medium text-text-primary hover:text-accent">
                    {release.name} {release.candidate && `· ${release.candidate}`}
                  </Link>
                  <p className="text-[12px] text-text-muted">
                    {release.artifacts.length} artifacts · {release.customers.length} customers
                  </p>
                </div>
                <EvidenceBadge value="FACT" />
              </li>
            ))}
          </ul>
        )}
      </TabSection>
    </div>
  )
}
