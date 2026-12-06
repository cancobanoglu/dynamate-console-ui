import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertTriangle, Check, GitBranch, Search } from 'lucide-react'
import { repositoriesApi } from '../../lib/api'
import { Modal } from '../ui/Modal'
import { cn } from '../../lib/utils'
import type { AvailableRepository } from '../../types'

const PROVIDER_LABELS: Record<string, string> = {
  azure_devops: 'Azure DevOps',
  github: 'GitHub',
  gitlab: 'GitLab',
  bitbucket: 'Bitbucket',
}

function formatSize(bytes: number | null): string | null {
  if (bytes == null || bytes <= 0) return null
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export interface ImportRepositoriesModalProps {
  projectId: string
  open: boolean
  onClose: () => void
}

export function ImportRepositoriesModal({ projectId, open, onClose }: ImportRepositoriesModalProps) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const { data, isLoading, error } = useQuery({
    queryKey: ['repositories', projectId, 'available'],
    queryFn: () => repositoriesApi.listAvailable(projectId, { limit: 500 }),
    enabled: open,
    staleTime: 60_000,
  })

  // Filter client-side: the list is already loaded, so typing stays instant and
  // does not re-hit the provider on every keystroke.
  const visible = useMemo(() => {
    const items = data?.items ?? []
    const needle = search.trim().toLowerCase()
    if (!needle) return items
    return items.filter(
      (r) =>
        r.name.toLowerCase().includes(needle) ||
        r.namespace.toLowerCase().includes(needle)
    )
  }, [data?.items, search])

  const importable = visible.filter((r) => !r.already_imported)
  const allVisibleSelected = importable.length > 0 && importable.every((r) => selected.has(r.clone_url))

  const importMutation = useMutation({
    mutationFn: (urls: string[]) => repositoriesApi.import(projectId, urls),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['repositories', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      const rejected = result.results.filter((r) => r.status === 'not_accessible')
      if (result.imported_count > 0) {
        toast.success(
          `${result.imported_count} repository imported` +
            (result.skipped_count > 0 ? ` · ${result.skipped_count} skipped` : '')
        )
      } else {
        toast.message('Nothing imported', {
          description: `${result.skipped_count} already present or unreachable`,
        })
      }
      if (rejected.length > 0) {
        toast.error(`${rejected.length} not visible to this project's git connection`)
      }
      setSelected(new Set())
      onClose()
    },
    onError: () => toast.error('Import failed'),
  })

  function toggle(url: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(url)) next.delete(url)
      else next.add(url)
      return next
    })
  }

  function toggleAllVisible() {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allVisibleSelected) importable.forEach((r) => next.delete(r.clone_url))
      else importable.forEach((r) => next.add(r.clone_url))
      return next
    })
  }

  const providerLabel = data ? PROVIDER_LABELS[data.provider] ?? data.provider : ''

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import repositories"
      size="lg"
      footer={
        <>
          <span className="mr-auto text-[12px] text-text-muted">
            {selected.size > 0
              ? `${selected.size} selected`
              : data
                ? `${data.total} available${providerLabel ? ` · ${providerLabel}` : ''}`
                : ''}
          </span>
          <button className="btn btn-secondary" onClick={onClose} disabled={importMutation.isPending}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={selected.size === 0 || importMutation.isPending}
            onClick={() => importMutation.mutate([...selected])}
          >
            {importMutation.isPending ? 'Importing…' : `Import ${selected.size || ''}`.trim()}
          </button>
        </>
      }
    >
      {error ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-[13px] text-amber-800">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle size={13} />
            Could not list repositories
          </div>
          {/* Most often: no git connection resolves for this project, or its token
              lost access. Both are fixed under Connections, not here. */}
          <p>
            Check that this project has a working git connection. The provider is queried live,
            so a failing connection test will fail here too.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              className="input pl-9"
              placeholder="Filter by name or project…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>

          {isLoading ? (
            <p className="py-10 text-center text-[13px] text-text-muted">
              Loading repositories from the provider…
            </p>
          ) : visible.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-text-muted">
              {search ? 'No repository matches that filter.' : 'No repositories available.'}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  className="text-[12px] font-medium text-accent hover:underline disabled:text-text-muted disabled:no-underline"
                  onClick={toggleAllVisible}
                  disabled={importable.length === 0}
                >
                  {allVisibleSelected ? 'Clear selection' : `Select all ${importable.length}`}
                </button>
                <span className="text-[11px] text-text-muted">
                  {visible.length} shown of {data?.total ?? 0}
                </span>
              </div>

              <ul className="max-h-[46vh] space-y-1 overflow-y-auto">
                {visible.map((repo) => (
                  <RepoRow
                    key={repo.clone_url}
                    repo={repo}
                    checked={selected.has(repo.clone_url)}
                    onToggle={() => toggle(repo.clone_url)}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}

function RepoRow({
  repo,
  checked,
  onToggle,
}: {
  repo: AvailableRepository
  checked: boolean
  onToggle: () => void
}) {
  const size = formatSize(repo.size_bytes)
  const disabled = repo.already_imported

  return (
    <li>
      <label
        className={cn(
          'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2',
          disabled
            ? 'cursor-default border-border bg-bg/40 opacity-60'
            : checked
              ? 'border-accent/40 bg-accent-light/40'
              : 'border-border bg-bg/50 hover:border-accent/30'
        )}
      >
        <input
          type="checkbox"
          className="mt-0.5"
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-[13px] font-semibold text-text-primary">{repo.name}</span>
            {repo.namespace && (
              <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
                {repo.namespace}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
              <GitBranch size={10} />
              {repo.default_branch}
            </span>
            {size && <span className="text-[11px] text-text-muted">{size}</span>}
            {repo.is_disabled && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">
                disabled
              </span>
            )}
            {disabled && (
              <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] text-green-700">
                <Check size={10} />
                imported
              </span>
            )}
          </span>
          {!disabled && (
            <code className="mt-0.5 block truncate font-mono text-[11px] text-text-muted">
              slug: {repo.suggested_slug}
            </code>
          )}
        </span>
      </label>
    </li>
  )
}
