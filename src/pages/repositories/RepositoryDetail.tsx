import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { dependenciesApi, repositoriesApi, systemApi } from '../../lib/api'
import { useProvideAskAnchor } from '../../components/copilot/askAnchorContext'
import { PageHeader } from '../../components/ui/PageHeader'
import { TabSection } from '../../components/ui/TabSection'
import { EvidenceBadge } from '../../components/evidence/EvidenceBadge'
import { StaleScanBanner } from '../../components/evidence/StaleScanBanner'
import type { DependencyModule } from '../../types'

export function RepositoryDetail() {
  const { projectId, repositoryId } = useParams<{ projectId: string; repositoryId: string }>()
  const { data: repo } = useQuery({
    queryKey: ['repository', repositoryId],
    queryFn: () => repositoriesApi.get(repositoryId!),
    enabled: !!repositoryId,
  })
  const { data: deps } = useQuery({
    queryKey: ['repo-deps', repositoryId],
    queryFn: () => dependenciesApi.repository(repositoryId!),
    enabled: !!repositoryId,
  })
  const { data: current } = useQuery({
    queryKey: ['system', projectId, 'current'],
    queryFn: () => systemApi.current(projectId!),
    enabled: !!projectId,
  })

  useProvideAskAnchor('repository', repo?.slug, repo?.slug)

  const modules = (deps?.modules ?? []) as DependencyModule[]
  const sha = current?.repositories?.find((item) => item.repository_id === repositoryId)?.commit_sha
  const provider = repo?.repo_url.includes('dev.azure.com') || repo?.repo_url.includes('visualstudio.com')
    ? 'azure_devops'
    : repo?.repo_url.includes('github.com')
      ? 'github'
      : repo?.repo_url.includes('gitlab')
        ? 'gitlab'
        : 'git'

  return (
    <div>
      <Link to={`/projects/${projectId}/repositories`} className="mb-3 inline-flex items-center gap-1 text-[13px] text-text-muted hover:text-text-primary">
        <ArrowLeft size={14} /> Back to repositories
      </Link>
      <PageHeader
        title={repo?.name ?? 'Repository'}
        subtitle={`${repo?.slug ?? ''} · ${provider}${sha ? ` · ${sha.slice(0, 12)}` : ''}`}
      />
      <StaleScanBanner status={current?.status} projectId={projectId} />
      <TabSection title="Dependencies" description="Modules discovered in the published snapshot">
        {modules.length === 0 ? (
          <p className="text-[13px] text-text-muted">No Maven modules in the current snapshot.</p>
        ) : (
          <ul className="space-y-2">
            {modules.map((module) => (
              <li key={module.id} className="rounded-lg border border-border px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{module.name}</span>
                  <span className="text-[11px] uppercase text-text-muted">{module.kind}</span>
                  <EvidenceBadge value="FACT" />
                </div>
                <p className="font-mono text-[12px] text-text-muted">{module.qualified_name}</p>
              </li>
            ))}
          </ul>
        )}
      </TabSection>
    </div>
  )
}
