import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { EvidenceList } from '../evidence/EvidenceList'
import { StaleScanBanner } from '../evidence/StaleScanBanner'

export function PrImpactPanel({
  impact,
  policy,
  aiAssessment,
  freshness,
}: {
  impact?: Record<string, unknown> | null
  policy?: Record<string, unknown> | null
  aiAssessment?: Record<string, unknown> | string | null
  freshness?: string | null
}) {
  if (!impact && !policy) return null
  const primary = (impact?.primary as Array<Record<string, unknown>>) || []
  const direct = (impact?.direct_consumers as Array<Record<string, unknown>>) || []
  const tests = (policy?.tests as Record<string, Array<Record<string, unknown>>>) || {}
  const blockers = (policy?.blockers as Array<Record<string, unknown>>) || []

  return (
    <div className="space-y-4">
      <StaleScanBanner status={freshness} />
      <div className="rounded-lg border border-border p-4">
        <div className="mb-2 flex items-center gap-2">
          <h3 className="text-text-primary">System Impact</h3>
          <EvidenceBadge value="FACT" />
        </div>
        <p className="mb-2 text-sm text-text-secondary">Primary changed entities</p>
        <ul className="space-y-1">
          {primary.map((entity) => (
            <li key={String(entity.stable_key || entity.id)}>
              <span className="font-bold">{String(entity.name)}</span>
              <span className="ml-2 text-xs text-text-muted">{String(entity.kind)}</span>
            </li>
          ))}
          {primary.length === 0 && <li className="text-text-secondary">No mapped entities.</li>}
        </ul>
        <p className="mb-1 mt-3 text-sm text-text-secondary">Direct consumers</p>
        <ul className="space-y-1">
          {direct.slice(0, 12).map((node) => (
            <li key={String(node.stable_key || node.id)}>{String(node.name)}</li>
          ))}
          {direct.length === 0 && <li className="text-text-secondary">None</li>}
        </ul>
      </div>
      <div className="rounded-lg border border-border p-4">
        <div className="mb-2 flex items-center gap-2">
          <h3 className="text-text-primary">Policy</h3>
          <EvidenceBadge value="POLICY" />
          {policy?.risk ? (
            <span className="text-sm font-semibold text-warning-fg">Risk {String(policy.risk)}</span>
          ) : null}
        </div>
        {blockers.length > 0 ? (
          <ul className="space-y-1 text-bad-fg">
            {blockers.map((blocker, index) => (
              <li key={index}>{String(blocker.message || blocker.code)}</li>
            ))}
          </ul>
        ) : (
          <p className="text-text-secondary">No blocking policy findings.</p>
        )}
        <p className="mt-2 text-sm text-text-secondary">
          AI may approve: {policy?.ai_may_approve ? 'yes' : 'no'}
        </p>
      </div>
      {aiAssessment && (
        <div className="rounded-lg border border-border p-4">
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-text-primary">AI Assessment</h3>
            <EvidenceBadge value="AI_ASSESSMENT" />
          </div>
          <p className="text-text-secondary">
            {typeof aiAssessment === 'string' ? aiAssessment : JSON.stringify(aiAssessment)}
          </p>
        </div>
      )}
      {tests.mandatory && (
        <div className="rounded-lg border border-border p-4">
          <h3 className="mb-2 text-text-primary">Recommended tests</h3>
          <EvidenceList
            items={[
              ...(tests.mandatory || []).map((item) => ({ class: item.class as string, excerpt: String(item.name) })),
              ...(tests.dependency_driven || []).map((item) => ({ class: item.class as string, excerpt: String(item.name) })),
              ...(tests.ai_recommended || []).map((item) => ({ class: item.class as string, excerpt: String(item.name) })),
            ]}
          />
        </div>
      )}
    </div>
  )
}
