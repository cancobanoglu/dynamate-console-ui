import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { IntakeDecisionBadge } from './IntakeDecisionBadge'

describe('IntakeDecisionBadge', () => {
  it('names the automation rule that routed the task', () => {
    render(<IntakeDecisionBadge decision={{ method: 'automation_rule', rule_name: 'Backend bugs' }} />)

    expect(screen.getByText(/Rule: Backend bugs/)).toBeInTheDocument()
  })

  it('falls back to the rule id when the rule has no name', () => {
    render(<IntakeDecisionBadge decision={{ method: 'automation_rule', rule_id: 'r-42' }} />)

    expect(screen.getByText(/Rule: r-42/)).toBeInTheDocument()
  })

  it('shows the LLM classifier confidence as a percentage', () => {
    render(<IntakeDecisionBadge decision={{ method: 'llm_classifier', confidence: 0.874 }} />)

    expect(screen.getByText(/LLM \(87%\)/)).toBeInTheDocument()
  })

  it('labels a task the user routed through the clarification dropdowns', () => {
    render(<IntakeDecisionBadge decision={{ method: 'clarification' }} />)

    expect(screen.getByText(/User Selection/)).toBeInTheDocument()
  })

  it('labels a task routed by the legacy slug parser', () => {
    render(<IntakeDecisionBadge decision={{ method: 'legacy_slug_parser' }} />)

    expect(screen.getByText(/Slug Match/)).toBeInTheDocument()
  })

  it('renders nothing when there is no intake decision', () => {
    const { container } = render(<IntakeDecisionBadge decision={null} />)

    expect(container).toBeEmptyDOMElement()
  })
})
