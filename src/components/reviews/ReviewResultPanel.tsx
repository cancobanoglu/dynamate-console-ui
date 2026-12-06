import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileCode2,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import type { ReviewInlineComment, TaskContext } from '../../types'

/**
 * A finished review, read the way a reviewer reads one.
 *
 * The old rendering required a merge-request url and inline comments before it
 * would treat a result as a review. On a provider where the agent cannot post —
 * Azure DevOps has no review tool for it to call — neither is present, so every
 * review fell through to the generic "Result" branch and arrived as one
 * undifferentiated wall of prose.
 *
 * Findings come first and are grouped by severity, because the question being
 * asked is "is there anything blocking". The evidence the agent was given stays
 * available but collapsed: it is context for the findings, not the finding.
 */

const SEVERITY_ORDER = ['blocking', 'high', 'low', 'positive'] as const

const SEVERITY_STYLE: Record<string, { label: string; className: string; icon: typeof AlertTriangle }> = {
  blocking: { label: 'Blocking', className: 'border-red-200 bg-red-50 text-red-700', icon: ShieldAlert },
  high: { label: 'High', className: 'border-amber-200 bg-amber-50 text-amber-800', icon: AlertTriangle },
  low: { label: 'Low', className: 'border-border bg-surface-muted text-text-secondary', icon: MessageSquare },
  positive: { label: 'Positive', className: 'border-accent/30 bg-accent-light text-accent', icon: CheckCircle2 },
}

interface ReviewResult {
  summary?: string
  inline_comments?: ReviewInlineComment[]
  mr_url?: string
  review_posted?: boolean
  review_post_detail?: string
  inline_posted?: number
}

export function ReviewResultPanel({
  result,
  context,
}: {
  result: ReviewResult
  context?: TaskContext | null
}) {
  const findings = result.inline_comments ?? []
  const grouped = SEVERITY_ORDER.map((severity) => ({
    severity,
    items: findings.filter((f) => (f.severity ?? 'low') === severity),
  })).filter((group) => group.items.length > 0)

  const blocking = findings.filter((f) => f.severity === 'blocking' || f.severity === 'high').length
  const pr = context?.pull_request
  const policy = context?.policy

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {policy?.ai_may_approve === false ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12px] font-medium text-amber-800">
            <ShieldAlert size={12} />
            Not approved — policy reserves sign-off for a person
          </span>
        ) : blocking > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12px] font-medium text-amber-800">
            <AlertTriangle size={12} />
            {blocking} finding{blocking === 1 ? '' : 's'} to address
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-light px-2.5 py-1 text-[12px] font-medium text-accent">
            <CheckCircle2 size={12} />
            No blocking findings
          </span>
        )}

        {policy?.risk && (
          <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-text-secondary">
            risk {policy.risk}
          </span>
        )}

        <PostState result={result} />

        {(pr?.web_url || result.mr_url) && (
          <a
            href={pr?.web_url || result.mr_url}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-[12px] font-medium text-accent"
          >
            <ExternalLink size={11} />
            {pr?.number ? `!${pr.number}` : 'Pull request'}
          </a>
        )}
      </div>

      {grouped.length > 0 && (
        <div className="space-y-3">
          {grouped.map(({ severity, items }) => (
            <div key={severity}>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                {SEVERITY_STYLE[severity].label}
                <span className="ml-1.5 font-mono">{items.length}</span>
              </p>
              <div className="space-y-1.5">
                {items.map((finding, index) => (
                  <Finding key={`${finding.path}:${finding.line}:${index}`} finding={finding} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {result.summary && (
        <Collapsible
          title={grouped.length > 0 ? 'Full write-up' : 'Findings'}
          defaultOpen={grouped.length === 0}
        >
          <div className="task-result-md">
            <ReactMarkdown>{result.summary}</ReactMarkdown>
          </div>
        </Collapsible>
      )}

      {context && (context.impact || context.policy) && (
        <Collapsible title="Evidence the agent was given">
          <EvidenceSummary context={context} />
        </Collapsible>
      )}
    </div>
  )
}

function PostState({ result }: { result: ReviewResult }) {
  if (result.mr_url) {
    return (
      <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-text-secondary">
        posted by the agent
      </span>
    )
  }
  if (result.review_posted) {
    return (
      <span className="rounded-full border border-accent/30 bg-accent-light px-2 py-0.5 text-[11px] text-accent">
        posted to the pull request
        {result.inline_posted ? ` · ${result.inline_posted} inline` : ''}
      </span>
    )
  }
  return (
    <span
      className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-text-muted"
      title={result.review_post_detail ?? 'This review has not been written back to the pull request.'}
    >
      not posted
    </span>
  )
}

function Finding({ finding }: { finding: ReviewInlineComment }) {
  const style = SEVERITY_STYLE[finding.severity ?? 'low'] ?? SEVERITY_STYLE.low
  const Icon = style.icon
  return (
    <div className={cn('rounded-md border px-3 py-2', style.className)}>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Icon size={11} />
        {finding.path && (
          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
            <FileCode2 size={10} />
            {finding.path}
            {finding.line ? `:${finding.line}` : ''}
          </span>
        )}
        {finding.posted === false && (
          <span className="rounded border border-current/30 px-1 text-[10px] opacity-80">not posted</span>
        )}
      </div>
      <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{finding.body}</p>
    </div>
  )
}

function EvidenceSummary({ context }: { context: TaskContext }) {
  const impact = context.impact ?? {}
  const policy = context.policy ?? {}
  const name = (entity: Record<string, unknown>) => String(entity.name ?? entity.stable_key ?? '')
  return (
    <dl className="space-y-2 text-[12px]">
      {(impact.primary?.length ?? 0) > 0 && (
        <Row label="Changes" value={impact.primary!.map(name).join(', ')} />
      )}
      {(impact.direct_consumers?.length ?? 0) > 0 && (
        <Row label="Direct consumers" value={impact.direct_consumers!.map(name).join(', ')} />
      )}
      {(impact.transitive_consumers?.length ?? 0) > 0 && (
        <Row
          label="Transitive"
          value={`${impact.transitive_consumers!.length} further module(s)`}
        />
      )}
      {(context.changed_files?.length ?? 0) > 0 && (
        <Row label="Changed files" value={`${context.changed_files!.length}`} />
      )}
      {(policy.blockers?.length ?? 0) > 0 && (
        <Row label="Policy blockers" value={policy.blockers!.map((b) => b.message).join(' · ')} />
      )}
      <p className="pt-1 text-[11px] text-text-muted">
        Derived from the published snapshot — Maven manifests only, so this is a floor on
        what the change reaches, not a ceiling.
      </p>
    </dl>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[128px_1fr] gap-2">
      <dt className="text-[11px] uppercase tracking-wide text-text-muted">{label}</dt>
      <dd className="font-mono text-[11.5px] text-text-secondary">{value}</dd>
    </div>
  )
}

function Collapsible({
  title,
  defaultOpen = false,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-md border border-border">
      <button
        className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-[12px] font-medium text-text-secondary"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
      >
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        {title}
      </button>
      {open && <div className="border-t border-border px-3 py-2.5">{children}</div>}
    </div>
  )
}
