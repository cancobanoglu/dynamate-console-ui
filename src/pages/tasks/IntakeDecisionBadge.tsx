import { Tag } from '../../components/ui/Tag'
import type { SlackIntakeDecision } from '../../types'

interface IntakeDecisionBadgeProps {
  decision: SlackIntakeDecision | null | undefined
}

/** How the Slack intake pipeline routed a task to its project, repository and agent. */
export function IntakeDecisionBadge({ decision }: IntakeDecisionBadgeProps) {
  if (!decision) return null
  switch (decision.method) {
    case 'automation_rule':
      return <Tag icon="🎯">Rule: {decision.rule_name ?? decision.rule_id ?? 'matched'}</Tag>
    case 'llm_classifier': {
      const pct = decision.confidence != null ? Math.round(decision.confidence * 100) : null
      return (
        <Tag icon="🤖">
          LLM{pct != null ? ` (${pct}%)` : ''}
        </Tag>
      )
    }
    case 'clarification':
      return <Tag icon="💬">User Selection</Tag>
    case 'legacy_slug_parser':
      return <Tag icon="📎">Slug Match</Tag>
    default:
      return null
  }
}
