import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, RefreshCw, Sparkles } from 'lucide-react'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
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

      {repo && <SemanticsSection repo={repo} />}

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

/**
 * The answer to "how does the platform know what this repository is for":
 * your words lead, the generated summary follows, and both feed the semantic
 * index that matches work-item text to repositories.
 *
 * System understanding is a joint effort on purpose — the scan can name the
 * modules, but only the team can say the intent, and intent is what a task's
 * words actually resemble.
 */
function SemanticsSection({ repo }: { repo: import('../../types').Repository }) {
  const t = useT()
  const queryClient = useQueryClient()
  const [description, setDescription] = useState(repo.description ?? '')
  useEffect(() => setDescription(repo.description ?? ''), [repo.description])
  const dirty = description !== (repo.description ?? '')

  const save = useMutation({
    mutationFn: async () => {
      const { repositoriesApi } = await import('../../lib/api')
      await repositoriesApi.update(repo.id, { description: description.trim() || null })
      return repositoriesApi.reindex(repo.id)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['repository', repo.id], updated)
      toast.success(t('repo.semantics.saved'))
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('repo.semantics.error')),
  })

  const reindex = useMutation({
    mutationFn: async () => {
      const { repositoriesApi } = await import('../../lib/api')
      return repositoriesApi.reindex(repo.id)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['repository', repo.id], updated)
      toast.success(t('repo.semantics.saved'))
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('repo.semantics.error')),
  })

  return (
    <TabSection
      title={t('repo.semantics.title')}
      description={t('repo.semantics.subtitle')}
      actions={
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'rounded-full border px-2 py-0.5 text-[10.5px] font-medium',
              repo.indexed
                ? 'border-accent/30 bg-accent-light text-accent'
                : 'border-amber-300 bg-amber-50 text-amber-800'
            )}
          >
            {repo.indexed ? t('repo.semantics.indexed') : t('repo.semantics.notIndexed')}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            disabled={reindex.isPending || save.isPending}
            onClick={() => reindex.mutate()}
          >
            <RefreshCw size={12} className={cn(reindex.isPending && 'animate-spin')} />
            {t('repo.semantics.reindex')}
          </button>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="form-label mb-1">{t('repo.semantics.description')}</p>
          <textarea
            className="input min-h-[110px] w-full font-normal"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('repo.semantics.descriptionHint')}
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-[11px] text-text-muted">{t('repo.semantics.descriptionHint')}</p>
            <button
              className="btn btn-primary btn-sm flex-shrink-0"
              disabled={!dirty || save.isPending}
              onClick={() => save.mutate()}
            >
              {save.isPending ? t('repo.semantics.saving') : t('repo.semantics.save')}
            </button>
          </div>
        </div>
        <div>
          <div className="mb-1 flex items-center gap-2">
            <p className="form-label mb-0">{t('repo.semantics.summary')}</p>
            <Sparkles size={12} className="text-text-muted" />
            <EvidenceBadge value="INFERENCE" />
            {repo.summarized_at && (
              <span className="font-mono text-[10.5px] text-text-muted">
                {new Date(repo.summarized_at).toLocaleString()}
              </span>
            )}
          </div>
          {repo.summary ? (
            <p className="whitespace-pre-wrap rounded-lg border border-border bg-bg px-3 py-2 text-[12.5px] text-text-secondary">
              {repo.summary}
            </p>
          ) : (
            <p className="text-[12.5px] text-text-muted">{t('repo.semantics.notIndexed')}</p>
          )}
          <p className="mt-1.5 text-[11px] text-text-muted">{t('repo.semantics.summaryHint')}</p>
        </div>
      </div>
    </TabSection>
  )
}
