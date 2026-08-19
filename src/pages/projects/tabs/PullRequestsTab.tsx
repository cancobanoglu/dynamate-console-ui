import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { GitPullRequest } from 'lucide-react'
import { pullRequestsApi, repositoriesApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { PrImpactPanel } from '../../../components/reviews/PrImpactPanel'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { SectionPrerequisites } from '../../../components/evidence/SectionPrerequisites'
import { LivePullRequests } from '../../../components/pull-requests/LivePullRequests'

export function PullRequestsTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [number, setNumber] = useState('')
  const [repositoryId, setRepositoryId] = useState('')
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null)

  const { data } = useQuery({
    queryKey: ['pull-requests', projectId],
    queryFn: () => pullRequestsApi.list(projectId),
  })
  const { data: repos } = useQuery({
    queryKey: ['repositories', projectId],
    queryFn: () => repositoriesApi.listByProject(projectId),
  })

  const analyze = useMutation({
    mutationFn: () => pullRequestsApi.analyze(projectId, { number, repository_id: repositoryId }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['pull-requests', projectId] })
      setSelected(result)
      toast.success('PR analysis started')
    },
    onError: () => toast.error('Failed to analyze pull request'),
  })

  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <TabSection
        title="Open now"
        description="Read straight from the provider — what is in flight, grouped into the changes the pull requests belong to"
      >
        <LivePullRequests projectId={projectId} />
      </TabSection>

      <SectionPrerequisites projectId={projectId} />

      <TabSection title="Analyze pull request" description="Deterministic impact first, then evidence-backed review">
        <div className="flex flex-wrap gap-2">
          <select className="input max-w-xs" value={repositoryId} onChange={(e) => setRepositoryId(e.target.value)}>
            <option value="">Select repository</option>
            {(repos?.items ?? []).map((repo) => (
              <option key={repo.id} value={repo.id}>{repo.name}</option>
            ))}
          </select>
          <input className="input max-w-[140px]" placeholder="PR / MR number" value={number} onChange={(e) => setNumber(e.target.value)} />
          <button
            className="btn btn-primary btn-sm"
            disabled={!number || !repositoryId || analyze.isPending}
            onClick={() => analyze.mutate()}
          >
            Analyze
          </button>
        </div>
      </TabSection>

      <TabSection title="Pull requests">
        {items.length === 0 ? (
          <EmptyState icon={GitPullRequest} title="No ingested pull requests" description="Analyze a GitHub, GitLab, or Azure DevOps PR to persist impact" />
        ) : (
          <ul className="space-y-2">
            {items.map((pr) => (
              <li key={pr.id}>
                <button
                  className="w-full rounded-lg border border-border px-3 py-2 text-left hover:bg-surface-muted"
                  onClick={() => pullRequestsApi.get(pr.id).then(setSelected)}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-text-primary">#{pr.number} {pr.title}</span>
                    <EvidenceBadge value="FACT" />
                    <span className="text-[11px] uppercase text-text-muted">{pr.provider}</span>
                  </div>
                  <p className="text-[12px] text-text-muted">{pr.source_branch} → {pr.target_branch}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </TabSection>

      {selected && (
        <TabSection title="Impact report">
          <PrImpactPanel
            impact={(selected.impact || (selected.latest_analysis as Record<string, unknown> | undefined)?.deterministic_findings) as Record<string, unknown>}
            policy={(selected.policy || (selected.latest_analysis as Record<string, unknown> | undefined)?.policy_result) as Record<string, unknown>}
            aiAssessment={(selected.latest_analysis as Record<string, unknown> | undefined)?.ai_assessment as Record<string, unknown> | undefined}
            freshness={String((selected.impact as Record<string, unknown> | undefined)?.freshness || '')}
          />
        </TabSection>
      )}
    </div>
  )
}
