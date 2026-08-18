import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Layers } from 'lucide-react'
import { changeSetsApi, repositoriesApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { SectionPrerequisites } from '../../../components/evidence/SectionPrerequisites'

export function ChangeSetsTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [objective, setObjective] = useState('')
  const [selectedRepos, setSelectedRepos] = useState<string[]>([])

  const { data } = useQuery({
    queryKey: ['change-sets', projectId],
    queryFn: () => changeSetsApi.list(projectId),
  })
  const { data: repos } = useQuery({
    queryKey: ['repositories', projectId],
    queryFn: () => repositoriesApi.listByProject(projectId),
  })

  const create = useMutation({
    mutationFn: () => changeSetsApi.create(projectId, { title, objective, repository_ids: selectedRepos }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['change-sets', projectId] })
      toast.success('Change set planned')
      setTitle('')
      setObjective('')
    },
    onError: () => toast.error('Failed to plan change set'),
  })

  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <SectionPrerequisites projectId={projectId} />

      <TabSection title="Plan a change set" description="Producer-before-consumer order, no writes until approval">
        <div className="space-y-3">
          <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="input min-h-[80px]" placeholder="Objective" value={objective} onChange={(e) => setObjective(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {(repos?.items ?? []).map((repo) => (
              <label key={repo.id} className="flex items-center gap-1.5 text-[12px]">
                <input
                  type="checkbox"
                  checked={selectedRepos.includes(repo.id)}
                  onChange={(e) =>
                    setSelectedRepos((current) =>
                      e.target.checked ? [...current, repo.id] : current.filter((id) => id !== repo.id)
                    )
                  }
                />
                {repo.name}
              </label>
            ))}
          </div>
          <button className="btn btn-primary btn-sm" disabled={!title || create.isPending} onClick={() => create.mutate()}>
            Create plan
          </button>
        </div>
      </TabSection>
      <TabSection title="Change sets">
        {items.length === 0 ? (
          <EmptyState icon={Layers} title="No change sets" description="Plan a multi-repository change with an evidence-backed DAG" />
        ) : (
          <ul className="space-y-2">
            {items.map((cs) => (
              <li key={cs.id} className="rounded-lg border border-border px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <Link to={`/change-sets/${cs.id}`} className="font-medium text-text-primary hover:text-accent">
                    {cs.title}
                  </Link>
                  <div className="flex items-center gap-2">
                    {cs.stale && <EvidenceBadge value="POLICY" />}
                    <span className="text-[11px] uppercase text-text-muted">{cs.status}</span>
                  </div>
                </div>
                <p className="text-[12px] text-text-muted">{cs.steps.length} ordered steps · {cs.items.length} repositories</p>
              </li>
            ))}
          </ul>
        )}
      </TabSection>
    </div>
  )
}
