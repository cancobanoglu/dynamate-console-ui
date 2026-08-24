import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bot, ChevronDown, ChevronRight, ExternalLink, GitPullRequest, Loader2, RefreshCw, Search, Target } from 'lucide-react'
import { livePullRequestsApi } from '../../lib/api'
import { EmptyState } from '../ui/EmptyState'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { useT } from '../../i18n/context'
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
/** Enough that a screenful is a screenful, not so few that paging is constant. */
const GROUPS_PER_PAGE = 15

export function LivePullRequests({ projectId }: { projectId: string }) {
  const t = useT()
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [onlyMultiRepo, setOnlyMultiRepo] = useState(false)
  const [filter, setFilter] = useState('')
  const [author, setAuthor] = useState('')
  const [page, setPage] = useState(0)

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['pull-requests', projectId, 'live'],
    queryFn: () => livePullRequestsApi.list(projectId),
    retry: false,
    staleTime: 30_000,
  })

  // Filtered across everything the group holds, not just its title: people look
  // for a work item, a repository or an author, and a pull request number is
  // often the only thing they have.
  // Who has how many open pull requests — the dropdown is also a small
  // answer on its own before anything is selected.
  const authors = useMemo(() => {
    const counts = new Map<string, number>()
    for (const group of data?.groups ?? [])
      for (const pr of group.pull_requests)
        if (pr.author) counts.set(pr.author, (counts.get(pr.author) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [data])

  const groups = useMemo(() => {
    const all = data?.groups ?? []
    let scoped = onlyMultiRepo ? all.filter((g) => g.repositories.length > 1) : all
    if (author) scoped = scoped.filter((g) => g.pull_requests.some((pr) => pr.author === author))
    const needle = filter.trim().toLowerCase()
    if (!needle) return scoped
    return scoped.filter((group) =>
      [
        group.work_item ?? '',
        ...group.repositories,
        ...group.authors,
        ...group.pull_requests.map((pr) => `${pr.number} ${pr.title} ${pr.source_branch}`),
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    )
  }, [data, onlyMultiRepo, author, filter])

  const pageCount = Math.max(1, Math.ceil(groups.length / GROUPS_PER_PAGE))
  const pageGroups = groups.slice(page * GROUPS_PER_PAGE, (page + 1) * GROUPS_PER_PAGE)

  const multiRepoCount = (data?.groups ?? []).filter((g) => g.repositories.length > 1).length

  if (isLoading) {
    // A live provider read takes seconds; a bare sentence read as a hang.
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="flex items-center justify-center gap-2 py-4 text-[13px] text-text-muted">
          <Loader2 size={15} className="animate-spin text-accent" />
          Reading open pull requests from the provider…
        </div>
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className="animate-pulse rounded-lg border border-border bg-surface px-3 py-3"
              style={{ animationDelay: `${index * 120}ms` }}
            >
              <div className="flex items-center gap-3">
                <div className="h-3 w-16 rounded bg-surface-muted" />
                <div className="h-3 w-2/5 rounded bg-surface-muted" />
                <div className="ml-auto h-3 w-24 rounded bg-surface-muted" />
              </div>
              <div className="mt-2 h-2.5 w-3/5 rounded bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>
    )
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
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          className="input pl-9"
          placeholder="Filter by work item, repository, author or pull request…"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value)
            setPage(0)
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[12px] text-text-muted">
          <span className="font-mono text-text-primary">{data.total}</span> open ·{' '}
          <span className="font-mono text-text-primary">{data.groups.length}</span> changes ·{' '}
          <span className="font-mono text-text-primary">{multiRepoCount}</span> span more than one repository
        </span>
        <select
          className={cn(
            'rounded-md border bg-surface px-2 py-1 text-[12px]',
            author ? 'border-accent/40 bg-accent-light text-accent' : 'border-border text-text-secondary'
          )}
          value={author}
          onChange={(event) => {
            setAuthor(event.target.value)
            setPage(0)
          }}
        >
          <option value="">{t('pr.filter.everyone')}</option>
          {authors.map(([name, count]) => (
            <option key={name} value={name}>
              {name} ({count})
            </option>
          ))}
        </select>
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
        {pageGroups.map((group) => {
          const key = group.work_item ?? '__ungrouped'
          return (
            <GroupCard
              key={key}
              group={group}
              projectId={projectId}
              author={author}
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

      {groups.length === 0 && (
        <p className="py-6 text-center text-[13px] text-text-muted">
          Nothing matches “{filter.trim()}”.
        </p>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-between pt-1">
          <span className="text-[12px] text-text-muted">
            Changes {page * GROUPS_PER_PAGE + 1}–
            {Math.min((page + 1) * GROUPS_PER_PAGE, groups.length)} of {groups.length}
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
  )
}

function GroupCard({
  group,
  projectId,
  author,
  open,
  onToggle,
}: {
  group: PullRequestGroup
  projectId: string
  author: string
  open: boolean
  onToggle: () => void
}) {
  const spansRepositories = group.repositories.length > 1
  // The person filter narrows the rows too — a group opened under a person's
  // name must not answer with someone else's pull requests.
  const shown = author
    ? group.pull_requests.filter((pr) => pr.author === author)
    : group.pull_requests
  const title = shown[0]?.title ?? group.pull_requests[0]?.title ?? ''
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
              {author && shown.length !== group.pull_requests.length
                ? `${shown.length} / ${group.pull_requests.length}`
                : group.pull_requests.length}{' '}
              PR{group.pull_requests.length === 1 ? '' : 's'} ·{' '}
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
          {shown.map((pr) => (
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
  const t = useT()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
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
      <ConfirmDialog
        open={confirming}
        body={t('confirm.review.body', { n: String(pr.number) })}
        busy={review.isPending}
        onConfirm={() => {
          setConfirming(false)
          review.mutate()
        }}
        onCancel={() => setConfirming(false)}
      />
      <button
        className="btn btn-secondary btn-sm"
        onClick={() => setConfirming(true)}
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
