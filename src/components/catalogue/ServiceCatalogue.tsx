import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Boxes, FileCode2, Radio, TriangleAlert, X } from 'lucide-react'
import { systemApi } from '../../lib/api'
import { EmptyState } from '../ui/EmptyState'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { cn } from '../../lib/utils'
import type { CatalogueEntry } from '../../types'

const PAGE_SIZE = 20

/**
 * What actually gets deployed, as declared by @SpringBootApplication — not what
 * the module naming convention suggests. Every column comes from a file, so a
 * setting a repository never declares is shown as a gap rather than guessed at.
 */
export function ServiceCatalogue({ projectId }: { projectId: string }) {
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)
  const [conflictsOnly, setConflictsOnly] = useState(false)
  const [selected, setSelected] = useState<CatalogueEntry | null>(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['catalogue', projectId],
    queryFn: () => systemApi.catalogue(projectId),
    retry: false,
  })

  const items = useMemo(() => data?.items ?? [], [data])

  const filtered = useMemo(() => {
    const needle = filter.trim().toLowerCase()
    return items.filter((entry) => {
      if (conflictsOnly && !entry.conflicts.name && !entry.conflicts.port) return false
      if (!needle) return true
      return [entry.name, entry.application_name, entry.port, entry.repository_slug, entry.main_class]
        .some((field) => (field ?? '').toLowerCase().includes(needle))
    })
  }, [items, filter, conflictsOnly])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const conflictCount = items.filter((e) => e.conflicts.name || e.conflicts.port).length
  const missingPort = items.filter((e) => !e.port).length

  if (isLoading) {
    return <p className="py-10 text-center text-[13px] text-text-muted">Reading the catalogue…</p>
  }
  if (isError) {
    return (
      <EmptyState
        icon={Boxes}
        title="No published snapshot yet"
        description={
          (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'Run a scan to discover the deployable services in this system.'
        }
      />
    )
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Boxes}
        title="No deployable services found"
        description="Nothing in this snapshot declares @SpringBootApplication. Libraries and UI repositories are expected to be absent."
      />
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="input flex-1 min-w-[220px]"
          placeholder="Filter by service, port, repository or main class…"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value)
            setPage(0)
          }}
        />
        <label
          className={cn(
            'flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-[12px]',
            conflictsOnly ? 'border-amber-400 bg-amber-50 text-amber-800' : 'border-border text-text-secondary'
          )}
        >
          <input
            type="checkbox"
            checked={conflictsOnly}
            onChange={(event) => {
              setConflictsOnly(event.target.checked)
              setPage(0)
            }}
          />
          Conflicts only
          <span className="font-mono">{conflictCount}</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-4 text-[12px] text-text-muted">
        <span>
          <span className="font-mono text-text-primary">{items.length}</span> deployable
          {data?.repositories_scanned ? ` of ${data.repositories_scanned} repositories scanned` : ''}
        </span>
        {missingPort > 0 && (
          <span>
            <span className="font-mono text-amber-700">{missingPort}</span> without a declared port
          </span>
        )}
        {conflictCount > 0 && (
          <span className="inline-flex items-center gap-1 text-amber-700">
            <TriangleAlert size={12} />
            {conflictCount} claim a name or port another service also claims
          </span>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0 space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-wide text-text-muted">
            <tr>
              <th className="py-2">Service</th>
              <th className="text-right">Port</th>
              <th className="text-right">Endpoints</th>
              <th className="text-right">Calls</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((entry) => (
              <tr
                key={entry.id}
                className={cn(
                  'cursor-pointer border-t border-border hover:bg-surface-muted',
                  selected?.id === entry.id && 'bg-surface-muted'
                )}
                onClick={() => setSelected(selected?.id === entry.id ? null : entry)}
              >
                <td className="py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-text-primary">{entry.name}</span>
                    {entry.conflicts.name && (
                      <span title="Another service declares this same spring.application.name">
                        <AlertTriangle size={12} className="text-amber-600" />
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-text-muted">
                    {entry.repository_slug ?? '—'}
                  </div>
                </td>
                <td className="text-right font-mono tabular-nums">
                  {entry.port ? (
                    <span className={cn(entry.conflicts.port && 'text-amber-700')}>{entry.port}</span>
                  ) : (
                    <span className="text-text-muted" title="No server.port declared in this repository">
                      —
                    </span>
                  )}
                </td>
                <td className="text-right font-mono tabular-nums text-text-secondary">
                  {entry.endpoint_count || '—'}
                </td>
                <td className="text-right font-mono tabular-nums text-text-secondary">
                  {entry.calls.length || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <p className="py-6 text-center text-[13px] text-text-muted">No service matches that filter.</p>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-between pt-1">
          <span className="text-[12px] text-text-muted">
            Rows {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <div className="flex items-center gap-2">
            <button className="btn btn-secondary btn-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span className="text-[12px] text-text-muted">{page + 1} / {pageCount}</span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={page >= pageCount - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
        </div>

        {/* Beside the table rather than beneath it, so the row that is open stays
            visible while its detail is read, and picking another row swaps the
            panel instead of moving the page under the cursor. */}
        <aside className="lg:sticky lg:top-4">
          {selected ? (
            <ServiceDetail
              entry={selected}
              projectId={projectId}
              onClose={() => setSelected(null)}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-border p-4 text-[12px] text-text-muted">
              Select a service to see its port, profiles, evidence and everything it is
              configured to call.
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

function ServiceDetail({
  entry,
  projectId,
  onClose,
}: {
  entry: CatalogueEntry
  projectId: string
  onClose: () => void
}) {
  const profiles = Object.keys(entry.feign_bindings)
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="truncate text-[15px] font-semibold text-text-primary">{entry.name}</h4>
          {entry.main_class && (
            <p className="truncate font-mono text-[11px] text-text-muted" title={entry.main_class}>
              {entry.main_class}
            </p>
          )}
        </div>
        <button
          className="btn btn-secondary btn-sm flex-shrink-0"
          onClick={onClose}
          aria-label="Close service detail"
        >
          <X size={13} />
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <EvidenceBadge value="FACT" />
        {entry.repository_id && (
          <Link
            to={`/projects/${projectId}/repositories/${entry.repository_id}`}
            className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-accent"
          >
            {entry.repository_slug}
          </Link>
        )}
        {entry.helm_chart && (
          <span
            title={entry.helm_chart}
            className="max-w-full truncate rounded-full border border-border bg-bg px-2 py-0.5 font-mono text-[11px] text-text-secondary"
          >
            {entry.helm_chart}
          </span>
        )}
      </div>

      <dl className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]">
        <Field label="Port" value={entry.port} />
        <Field label="Endpoints" value={entry.endpoint_count ? String(entry.endpoint_count) : null} />
        <Field label="Context path" value={entry.context_path} />
        <Field label="Profiles" value={entry.profiles.join(', ') || null} />
      </dl>
      <div className="mb-3 text-[12px]">
        <Field
          label="Module"
          value={entry.module_path === '.' ? 'repository root' : entry.module_path}
        />
      </div>

      {entry.evidence && (
        <div className="mb-3 rounded border border-border bg-bg px-2 py-1.5">
          <p className="flex items-center gap-1.5 font-mono text-[11px] text-text-muted">
            <FileCode2 size={11} className="flex-shrink-0" />
            <span className="truncate" title={entry.evidence.path}>
              {entry.evidence.path}
              {entry.evidence.line ? `:${entry.evidence.line}` : ''}
            </span>
          </p>
          {entry.evidence.commit_sha && (
            <p className="mt-0.5 pl-[18px] font-mono text-[10.5px] text-text-muted">
              @ {entry.evidence.commit_sha.slice(0, 10)}
            </p>
          )}
        </div>
      )}

      {profiles.length > 0 && (
        <div className="mb-2">
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-text-muted">
            <Radio size={11} />
            Configured to call
          </p>
          {profiles.map((profile) => (
            <div key={profile} className="mb-2">
              <p className="mb-1 font-mono text-[11px] text-text-secondary">{profile}</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(entry.feign_bindings[profile]).map(([name, url]) => (
                  <span
                    key={name}
                    title={url}
                    className="rounded border border-border bg-bg px-1.5 py-0.5 font-mono text-[11px] text-text-secondary"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {entry.warnings.length > 0 && (
        <ul className="mt-2 space-y-1">
          {entry.warnings.map((warning) => (
            <li key={warning} className="flex items-center gap-1.5 text-[12px] text-amber-700">
              <AlertTriangle size={11} />
              {warning}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] uppercase tracking-wide text-text-muted">{label}</dt>
      <dd
        className={cn('truncate font-mono', value ? 'text-text-primary' : 'text-text-muted')}
        title={value ?? undefined}
      >
        {value ?? '—'}
      </dd>
    </div>
  )
}
