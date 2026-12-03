import type { SlackIntakeDecision } from '../../types'

interface IntakeDecisionBadgeProps {
  decision: SlackIntakeDecision | null | undefined
}

/** How the Slack intake pipeline routed a task to its project, repository and agent. */
export function IntakeDecisionBadge({ decision }: IntakeDecisionBadgeProps) {
  if (!decision) return null
  switch (decision.method) {
    case 'automation_rule':
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800 border border-green-200">
          🎯 Rule: {decision.rule_name ?? decision.rule_id ?? 'matched'}
        </span>
      )
    case 'llm_classifier': {
      const pct = decision.confidence != null ? Math.round(decision.confidence * 100) : null
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-light text-accent border border-accent/20">
          🤖 LLM{pct != null ? ` (${pct}%)` : ''}
        </span>
      )
    }
    case 'clarification':
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
          💬 User Selection
        </span>
      )
    case 'legacy_slug_parser':
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
          📎 Slug Match
        </span>
      )
    default:
      return null
  }
}
