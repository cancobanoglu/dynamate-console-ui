import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bot, ChevronDown, ChevronRight, ExternalLink, GitPullRequest, Loader2, RefreshCw, Target } from 'lucide-react'
import { livePullRequestsApi } from '../../lib/api'
import { EmptyState } from '../ui/EmptyState'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { cn } from '../../lib/utils'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import type { LivePullRequest, PullRequestGroup } from '../../types'

/**
 * What is in flight right now, grouped into the changes the pull requests belong to.
 *
 * Read live rather than stored: an open pull request gets reviewed, rebased,
 * merged and abandoned, so a synced copy would answer "what was true when we
 * last looked" to a question only ever asked about now.
 *
 * The grouping is the point. Ninety-three open pull requests is a list nobody
 * reads; the thirteen that span more than one repository are the changes that
 * need looking at whole, and they sort to the top.
 */
export function LivePullRequests({ projectId }: { projectId: string }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [onlyMultiRepo, setOnlyMultiRepo] = useState(false)

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['pull-requests', projectId, 'live'],
    queryFn: () => livePullRequestsApi.list(projectId),
    retry: false,
    staleTime: 30_000,
  })

  const groups = useMemo(() => {
    const all = data?.groups ?? []
    return onlyMultiRepo ? all.filter((g) => g.repositories.length > 1) : all
  }, [data, onlyMultiRepo])

  const multiRepoCount = (data?.groups ?? []).filter((g) => g.repositories.length > 1).length

  if (isLoading) {
    return <p className="py-8 text-center text-[13px] text-text-muted">Reading open pull requests…</p>
  }
  if (isError) {
    return (
      <EmptyState
        icon={GitPullRequest}
        title="Could not read pull requests"
        description={
          (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'The git connection did not return pull requests.'
        }
      />
    )
  }
  if (!data || data.total === 0) {
    return <EmptyState icon={GitPullRequest} title="Nothing open" description="No pull request is open on the provider right now." />
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[12px] text-text-muted">
          <span className="font-mono text-text-primary">{data.total}</span> open ·{' '}
          <span className="font-mono text-text-primary">{data.groups.length}</span> changes ·{' '}
          <span className="font-mono text-text-primary">{multiRepoCount}</span> span more than one repository
        </span>
        <label
          className={cn(
            'flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1 text-[12px]',
            onlyMultiRepo ? 'border-accent/40 bg-accent-light text-accent' : 'border-border text-text-secondary'
          )}
        >
          <input
            type="checkbox"
            checked={onlyMultiRepo}
            onChange={(event) => setOnlyMultiRepo(event.target.checked)}
          />
          Multi-repository only
        </label>
        <button className="btn btn-secondary btn-sm ml-auto" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={12} className={cn(isFetching && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {data.untracked_repositories.length > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          Open on repositories this project does not track:{' '}
          {data.untracked_repositories.join(', ')}
        </p>
      )}

      <div className="space-y-2">
        {groups.map((group) => {
          const key = group.work_item ?? '__ungrouped'
          return (
            <GroupCard
              key={key}
              group={group}
              projectId={projectId}
              open={expanded.has(key)}
              onToggle={() =>
                setExpanded((current) => {
                  const next = new Set(current)
                  if (next.has(key)) next.delete(key)
                  else next.add(key)
                  return next
                })
              }
            />
          )
        })}
      </div>
    </div>
  )
}

function GroupCard({
  group,
  projectId,
  open,
  onToggle,
}: {
  group: PullRequestGroup
  projectId: string
  open: boolean
  onToggle: () => void
}) {
  const spansRepositories = group.repositories.length > 1
  const title = group.pull_requests[0]?.title ?? ''
  return (
    <div
      className={cn(
        'rounded-lg border bg-surface',
        spansRepositories ? 'border-accent/30' : 'border-border'
      )}
    >
      <button
        className="flex w-full items-start gap-2 px-3 py-2.5 text-left"
        onClick={onToggle}
        aria-expanded={open}
      >
        {open ? <ChevronDown size={14} className="mt-0.5 flex-shrink-0 text-text-muted" /> : <ChevronRight size={14} className="mt-0.5 flex-shrink-0 text-text-muted" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {group.work_item ? (
              <>
                <span className="font-mono text-[13px] font-semibold text-text-primary">
                  {group.work_item}
                </span>
                <EvidenceBadge value={group.class} />
              </>
            ) : (
              <span className="text-[13px] font-medium text-text-secondary">
                No work item in the title
              </span>
            )}
            <span className="text-[12px] text-text-muted">
              {group.pull_requests.length} PR{group.pull_requests.length === 1 ? '' : 's'} ·{' '}
              {group.repositories.length} repositor{group.repositories.length === 1 ? 'y' : 'ies'}
            </span>
          </div>
          {group.work_item && title && (
            <p className="truncate text-[12.5px] text-text-secondary">{title}</p>
          )}
          <p className="truncate font-mono text-[11px] text-text-muted">
            {group.repositories.join(', ')}
          </p>
        </div>
        {spansRepositories && group.repositories.length > 0 && (
          <Link
            to={`/projects/${projectId}/impact?seeds=${encodeURIComponent(group.repositories.join(','))}`}
            className="btn btn-secondary btn-sm flex-shrink-0"
            onClick={(event) => event.stopPropagation()}
            title="Trace what this change reaches"
          >
            <Target size={12} />
            Impact
          </Link>
        )}
      </button>

      {open && (
        <ul className="border-t border-border">
          {group.pull_requests.map((pr) => (
            <PullRequestRow
              key={`${pr.repository_name}#${pr.number}`}
              pr={pr}
              projectId={projectId}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function PullRequestRow({ pr, projectId }: { pr: LivePullRequest; projectId: string }) {
  const navigate = useNavigate()
  const review = useMutation({
    mutationFn: () => livePullRequestsApi.review(projectId, pr),
    onSuccess: (result) => {
      toast.success(`Review queued — ${result.changed_files} changed files, evidence attached`)
      navigate(`/tasks/${result.task_id}`)
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Could not start the review'),
  })
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-2 last:border-b-0">
      <Link
        to={`/projects/${projectId}/pull-requests/${pr.number}`}
        className="font-mono text-[12px] text-text-muted hover:text-accent"
      >
        !{pr.number}
      </Link>
      <Link
        to={`/projects/${projectId}/pull-requests/${pr.number}`}
        className="min-w-0 flex-1 truncate text-[12.5px] text-text-primary hover:text-accent"
      >
        {pr.title}
      </Link>
      <span className="font-mono text-[11px] text-text-muted">
        {pr.source_branch} → {pr.target_branch}
      </span>
      <span className="text-[11px] text-text-muted">{pr.author}</span>
      {pr.is_draft && (
        <span className="rounded border border-border bg-bg px-1.5 py-0.5 text-[10.5px] text-text-muted">
          draft
        </span>
      )}
      {pr.merge_status && pr.merge_status !== 'succeeded' && (
        <span
          className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10.5px] text-amber-800"
          title="Azure DevOps reports this branch does not merge cleanly"
        >
          {pr.merge_status}
        </span>
      )}
      <button
        className="btn btn-secondary btn-sm"
        onClick={() => review.mutate()}
        disabled={review.isPending || !pr.repository_id}
        title={
          pr.repository_id
            ? 'Hand this to a review agent, with the graph evidence attached'
            : 'This repository is not tracked by the project'
        }
      >
        {review.isPending ? <Loader2 size={11} className="animate-spin" /> : <Bot size={11} />}
        Review
      </button>
      {pr.web_url && (
        <a
          href={pr.web_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-text-muted hover:text-accent"
          title="Open on the provider"
        >
          <ExternalLink size={12} />
        </a>
      )}
    </li>
  )
}
