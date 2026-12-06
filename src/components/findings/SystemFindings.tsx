import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Info, ShieldAlert } from 'lucide-react'
import { systemApi } from '../../lib/api'
import { EmptyState } from '../ui/EmptyState'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { SystemFinding } from '../../types'

/**
 * What the scan found wrong with the system.
 *
 * Each of these was already being computed and shown nowhere, or shown in one
 * screen it half belonged to. Together they answer a question the console could
 * not otherwise be asked. All of them are deterministic — read from files, not
 * judged — so every row carries FACT rather than a confidence.
 *
 * The reason a finding matters is written next to it. A list of anomalies with
 * no explanation gets ignored, and the ones here are easy to dismiss until you
 * know what they cost: two services answering to one name is not untidiness,
 * it is a caller reaching the wrong one.
 */

const SEVERITY = {
  high: { labelKey: 'findings.severity.high', className: 'border-red-200 bg-red-50 text-red-700', icon: ShieldAlert },
  medium: { labelKey: 'findings.severity.medium', className: 'border-amber-200 bg-amber-50 text-amber-800', icon: AlertTriangle },
  low: { labelKey: 'findings.severity.low', className: 'border-border bg-surface-muted text-text-secondary', icon: Info },
} as const

export function SystemFindings({ projectId }: { projectId: string }) {
  const t = useT()
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['system-findings', projectId],
    queryFn: () => systemApi.findings(projectId),
    retry: false,
  })

  if (isLoading) {
    return <p className="py-8 text-center text-[13px] text-text-muted">{t('findings.loading')}</p>
  }
  if (isError) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title={t('findings.none.title')}
        description={
          (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          t('findings.none.description')
        }
      />
    )
  }

  const findings = data?.findings ?? []
  const failed = data?.repositories_failed ?? []

  if (findings.length === 0 && failed.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-light px-4 py-3 text-[13px] text-accent">
        <CheckCircle2 size={15} />
        {t('findings.clear')}
      </div>
    )
  }

  const counts = {
    high: findings.filter((f) => f.severity === 'high').length,
    medium: findings.filter((f) => f.severity === 'medium').length,
    low: findings.filter((f) => f.severity === 'low').length,
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-[12px] text-text-muted">
        <span className="font-mono text-text-primary">
          {t('findings.across', { total: data?.total ?? 0, checks: findings.length })}
        </span>
        {(['high', 'medium', 'low'] as const).map((severity) =>
          counts[severity] > 0 ? (
            <span
              key={severity}
              className={cn('rounded-full border px-2 py-0.5 text-[11px]', SEVERITY[severity].className)}
            >
              {counts[severity]} {t(SEVERITY[severity].labelKey).toLowerCase()}
            </span>
          ) : null
        )}
        <EvidenceBadge value="FACT" />
      </div>

      {failed.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5">
          <p className="mb-1 text-[13px] font-medium text-red-800">
            {failed.length} repositor{failed.length === 1 ? 'y' : 'ies'} could not be read
          </p>
          <ul className="space-y-0.5">
            {failed.map((repo) => (
              <li key={repo.slug ?? repo.repo_url} className="font-mono text-[11.5px] text-red-700">
                {repo.slug} — {repo.error}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-red-700">
            Nothing in them is in the graph, so every answer here excludes them.
          </p>
        </div>
      )}

      {findings.map((finding) => (
        <FindingCard key={finding.kind} finding={finding} />
      ))}
    </div>
  )
}

/**
 * A finding's words, in the reader's language.
 *
 * The backend sends a stable `kind` alongside its own English title; the words
 * live here because presentation is the console's job and the check should not
 * have to know who is reading it. A kind with no entry falls back to what the
 * backend sent, so a check added tomorrow appears in English rather than not at
 * all.
 */
function findingText(
  t: ReturnType<typeof useT>,
  finding: SystemFinding,
  part: 'title' | 'detail' | 'why'
): string {
  const key = `finding.${finding.kind}.${part}` as Parameters<typeof t>[0]
  const translated = t(key)
  if (translated !== key) return translated
  return part === 'title' ? finding.title : part === 'detail' ? finding.detail : finding.why_it_matters
}

function FindingCard({ finding }: { finding: SystemFinding }) {
  const t = useT()
  const [open, setOpen] = useState(finding.severity === 'high')
  const meta = SEVERITY[finding.severity] ?? SEVERITY.low
  const Icon = meta.icon
  return (
    <div className={cn('rounded-lg border bg-surface', finding.severity === 'high' ? 'border-red-200' : 'border-border')}>
      <button
        className="flex w-full items-start gap-2 px-3 py-2.5 text-left"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
      >
        {open ? (
          <ChevronDown size={14} className="mt-0.5 flex-shrink-0 text-text-muted" />
        ) : (
          <ChevronRight size={14} className="mt-0.5 flex-shrink-0 text-text-muted" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10.5px]', meta.className)}>
              <Icon size={10} />
              {t(meta.labelKey)}
            </span>
            <span className="text-[13.5px] font-medium text-text-primary">{findingText(t, finding, 'title')}</span>
            <span className="font-mono text-[12px] text-text-muted">{finding.count}</span>
          </div>
          <p className="text-[12px] text-text-secondary">{findingText(t, finding, 'detail')}</p>
        </div>
      </button>

      {open && (
        <div className="space-y-2.5 border-t border-border px-3 py-2.5">
          <ul className="space-y-1">
            {finding.items.map((item, index) => (
              <li key={index} className="rounded border border-border bg-bg px-2 py-1.5 font-mono text-[11.5px] text-text-secondary">
                <ItemLine item={item} />
              </li>
            ))}
          </ul>
          <p className="text-[11.5px] leading-relaxed text-text-muted">
            <span className="font-medium text-text-secondary">{t('findings.whyItMatters')} </span>
            {findingText(t, finding, 'why')}
          </p>
        </div>
      )}
    </div>
  )
}

/**
 * Findings do not share a shape — one is a client name with several targets,
 * another is a ratio — so each is rendered from what it actually holds rather
 * than forced into a common table with mostly empty columns.
 */
function ItemLine({ item }: { item: Record<string, unknown> }) {
  if (Array.isArray(item.targets)) {
    const targets = item.targets as Array<{ service: string; port?: string; callers: string[] }>
    return (
      <div className="space-y-0.5">
        <span className="text-text-primary">{String(item.client_name)}</span>
        <span className="ml-1.5 text-[10.5px] text-text-muted">{String(item.profile)} profile</span>
        {targets.map((target) => (
          <div key={target.service} className="pl-3">
            → <span className="text-text-primary">{target.service}</span>
            {target.port && <span className="text-text-muted">:{target.port}</span>}
            <span className="text-text-muted"> — from {target.callers.join(', ')}</span>
          </div>
        ))}
      </div>
    )
  }
  if (typeof item.share_percent === 'number') {
    return (
      <span>
        {String(item.unresolved)} of {String(item.total)} dependencies —{' '}
        <span className="text-text-primary">{String(item.share_percent)}%</span>
      </span>
    )
  }
  const [label, ...rest] = Object.entries(item)
  return (
    <span>
      <span className="text-text-primary">{String(label[1])}</span>
      {rest.length > 0 && (
        <span className="text-text-muted">
          {' — '}
          {rest
            .map(([, value]) => (Array.isArray(value) ? value.join(', ') : String(value)))
            .filter(Boolean)
            .join(' · ')}
        </span>
      )}
    </span>
  )
}
