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
import { Tag } from '../ui/Tag'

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
  blocking: { label: 'Blocking', className: 'border-danger-border bg-bad-bg text-bad-fg', icon: ShieldAlert },
  high: { label: 'High', className: 'border-warning-border bg-warning-bg text-warning-fg', icon: AlertTriangle },
  low: { label: 'Low', className: 'border-border bg-surface-muted text-text-secondary', icon: MessageSquare },
  positive: { label: 'Positive', className: 'border-border bg-good-bg text-good-fg', icon: CheckCircle2 },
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
          <Tag tone="warning" icon={<ShieldAlert size={12} />}>
            Not approved — policy reserves sign-off for a person
          </Tag>
        ) : blocking > 0 ? (
          <Tag tone="warning" icon={<AlertTriangle size={12} />}>
            {blocking} finding{blocking === 1 ? '' : 's'} to address
          </Tag>
        ) : (
          <Tag tone="good" icon={<CheckCircle2 size={12} />}>
            No blocking findings
          </Tag>
        )}

        {policy?.risk && (
          <Tag>
            risk {policy.risk}
          </Tag>
        )}

        <PostState result={result} />

        {(pr?.web_url || result.mr_url) && (
          <a
            href={pr?.web_url || result.mr_url}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-accent"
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
              <p className="mb-1.5 text-xs font-semibold text-text-secondary">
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
      <Tag>
        posted by the agent
      </Tag>
    )
  }
  if (result.review_posted) {
    return (
      <Tag tone="good" icon={<CheckCircle2 size={12} />}>
        posted to the pull request
        {result.inline_posted ? ` · ${result.inline_posted} inline` : ''}
      </Tag>
    )
  }
  return (
    <Tag title={result.review_post_detail ?? 'This review has not been written back to the pull request.'}>
      not posted
    </Tag>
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
          <span className="inline-flex items-center gap-1 font-mono text-sm">
            <FileCode2 size={10} />
            {finding.path}
            {finding.line ? `:${finding.line}` : ''}
          </span>
        )}
        {finding.posted === false && (
          <span className="rounded border border-current px-1 text-xs">not posted</span>
        )}
      </div>
      <p className="whitespace-pre-wrap leading-relaxed">{finding.body}</p>
    </div>
  )
}

function EvidenceSummary({ context }: { context: TaskContext }) {
  const impact = context.impact ?? {}
  const policy = context.policy ?? {}
  const name = (entity: Record<string, unknown>) => String(entity.name ?? entity.stable_key ?? '')
  return (
    <dl className="space-y-2 text-sm">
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
      <p className="pt-1 text-sm text-text-secondary">
        Derived from the published snapshot — Maven manifests only, so this is a floor on
        what the change reaches, not a ceiling.
      </p>
    </dl>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[128px_1fr] gap-2">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="font-mono text-sm text-text-secondary">{value}</dd>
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
        className="flex w-full items-center gap-1.5 px-3 py-2 text-left font-bold text-text-primary"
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
