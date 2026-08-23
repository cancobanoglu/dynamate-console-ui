import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, FileCode2, X } from 'lucide-react'
import { systemApi } from '../../lib/api'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { useT } from '../../i18n/context'

/**
 * The manifest, as the provider holds it right now — read-only on purpose.
 *
 * This file is the source the environment screen was parsed from; showing it
 * whole answers "what exactly does dev say it runs" without a trip to Azure.
 * The note under the header states the editing policy out loud: the platform
 * proposes changes as pull requests, people merge them.
 */
export function ManifestPanel({
  projectId,
  environmentId,
  label,
}: {
  projectId: string
  environmentId: string
  label: string
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['environment-manifest', environmentId],
    queryFn: () => systemApi.environmentManifest(projectId, environmentId),
    enabled: open,
    staleTime: 30_000,
  })

  return (
    <>
      <span
        role="button"
        tabIndex={0}
        className="btn btn-secondary btn-sm"
        onClick={(event) => {
          event.stopPropagation()
          setOpen(true)
        }}
        onKeyDown={(event) => event.key === 'Enter' && setOpen(true)}
      >
        <FileCode2 size={11} />
        {t('environments.manifest')}
      </span>

      {/* Portaled: the trigger lives inside the row-toggle button, and a
          panel rendered there would nest buttons and bubble every click
          into the toggle. */}
      {open &&
        createPortal(
        <div
          className="fixed inset-y-0 right-0 z-50 flex w-[640px] max-w-[95vw] flex-col border-l border-border bg-surface shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <FileCode2 size={14} className="text-accent" />
            <span className="text-[13px] font-semibold text-text-primary">{label}</span>
            {data && (
              <span className="min-w-0 truncate font-mono text-[11px] text-text-muted">
                {data.repository}:{data.path}
                {data.commit && ` · ${data.commit.slice(0, 10)}`}
              </span>
            )}
            <EvidenceBadge value="FACT" />
            {data?.url && (
              <a href={data.url} target="_blank" rel="noreferrer" className="text-text-muted hover:text-accent">
                <ExternalLink size={13} />
              </a>
            )}
            <button
              className="ml-auto rounded p-1 text-text-muted hover:bg-surface-muted"
              onClick={(event) => {
                event.stopPropagation()
                setOpen(false)
              }}
            >
              <X size={14} />
            </button>
          </div>
          <p className="border-b border-border bg-bg px-4 py-2 text-[11.5px] text-text-muted">
            {t('environments.manifest.note')}
          </p>
          <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
            {isLoading && <p className="text-[12.5px] text-text-muted">…</p>}
            {isError && (
              <p className="text-[12.5px] text-red-700">
                {(error as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
                  t('environments.manifest.error')}
              </p>
            )}
            {data && (
              <>
                {data.truncated && (
                  <p className="mb-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11.5px] text-amber-800">
                    {t('environments.manifest.truncated')}
                  </p>
                )}
                <pre className="whitespace-pre font-mono text-[11.5px] leading-[1.5] text-text-secondary">
                  {data.content}
                </pre>
              </>
            )}
          </div>
        </div>,
          document.body
        )}
    </>
  )
}
