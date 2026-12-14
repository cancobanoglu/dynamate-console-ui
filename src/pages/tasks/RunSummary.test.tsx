import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RunSummary } from './RunSummary'
import type { ModelEndpoint, RunMetrics, Task } from '../../types'

const TASK: Task = {
  id: 't-1',
  title: 'Add a health endpoint',
  status: 'done',
  kind: 'coding',
  source: 'api',
  branch_from: 'main',
  created_at: '2026-12-04T09:44:09Z',
}

const RAN_ON_OPENCODE: RunMetrics = {
  cli: 'opencode',
  cli_version: 'opencode v2.4.3',
  model: 'poc-coder',
  model_endpoint: {
    id: 'e-task',
    name: 'Self-hosted coder',
    base_url: 'http://litellm.internal:4000',
    context_window: 128000,
  },
  ending: 'completed',
  duration_seconds: 7.412,
  turns: 4,
  input_tokens: 48082,
  output_tokens: 454,
}

const ENDPOINT: ModelEndpoint = {
  id: 'e-task',
  name: 'Self-hosted coder',
  base_url: 'http://litellm.internal:4000',
  model_name: 'poc-coder',
  context_window: 128000,
  api_key_masked: 'sk-…key',
}

function ran(metrics: Partial<RunMetrics> = {}, task: Partial<Task> = {}): Task {
  return { ...TASK, ...task, run_metrics: { ...RAN_ON_OPENCODE, ...metrics } }
}

describe('RunSummary, once the task has been run', () => {
  it('names the CLI and the version it printed', () => {
    render(<RunSummary task={ran()} />)

    expect(screen.getByText('OpenCode')).toBeInTheDocument()
    expect(screen.getByText('opencode v2.4.3')).toBeInTheDocument()
  })

  it('says so when the CLI did not tell its version', () => {
    render(<RunSummary task={ran({ cli_version: null })} />)

    expect(screen.getByText('version not recorded')).toBeInTheDocument()
  })

  it('names the model, the endpoint it went through and that gateway\'s address', () => {
    render(<RunSummary task={ran()} />)

    expect(screen.getByText('poc-coder via Self-hosted coder')).toBeInTheDocument()
    expect(screen.getByText('http://litellm.internal:4000')).toBeInTheDocument()
  })

  it('says when the run went to the Anthropic API without a gateway', () => {
    render(<RunSummary task={ran({ cli: 'claude_code', model: 'claude-haiku-5-5', model_endpoint: null })} />)

    expect(screen.getByText('claude-haiku-5-5')).toBeInTheDocument()
    expect(screen.getByText('Anthropic API (no gateway)')).toBeInTheDocument()
  })

  it('says when the CLI was left to its own default model', () => {
    render(<RunSummary task={ran({ cli: 'claude_code', model: null, model_endpoint: null })} />)

    expect(screen.getByText("The CLI's default model")).toBeInTheDocument()
  })

  it.each([
    ['completed', 'Completed'],
    ['failed', 'Failed'],
    ['timed_out', 'Timed out'],
    ['cancelled', 'Stopped: task cancelled'],
    ['setup_failed', 'Setup failed'],
    ['cli_not_installed', 'CLI not installed'],
  ] as const)('says how the run ended: %s', (ending, shown) => {
    render(<RunSummary task={ran({ ending })} />)

    expect(screen.getByText(shown)).toBeInTheDocument()
  })

  it('shows a short run in seconds and a long one in minutes', () => {
    const { unmount } = render(<RunSummary task={ran({ duration_seconds: 7.412 })} />)
    expect(screen.getByText('7.4 s')).toBeInTheDocument()
    unmount()

    render(<RunSummary task={ran({ duration_seconds: 605.2 })} />)
    expect(screen.getByText('10 min 5 s')).toBeInTheDocument()
  })

  it('shows turns and tokens as the CLI reported them', () => {
    render(<RunSummary task={ran()} />)

    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('48,082 in · 454 out')).toBeInTheDocument()
  })

  it('marks the one token count the CLI left out', () => {
    render(<RunSummary task={ran({ input_tokens: 15362, output_tokens: null })} />)

    expect(screen.getByText('15,362 in · ? out')).toBeInTheDocument()
  })

  it('says which numbers the CLI did not report', () => {
    render(<RunSummary task={ran({ turns: null, input_tokens: null, output_tokens: null })} />)

    expect(screen.getAllByText('not reported')).toHaveLength(2)
  })

  it('marks the CLI and the model the task chose itself', () => {
    render(<RunSummary task={ran({}, { cli: 'opencode', model_endpoint_id: 'e-task' })} />)

    expect(screen.getAllByText('chosen for this task')).toHaveLength(2)
  })

  it('marks nothing when the task ran as its agent is set up', () => {
    render(<RunSummary task={ran()} />)

    expect(screen.queryByText('chosen for this task')).not.toBeInTheDocument()
  })
})

describe('RunSummary, before the task has been run', () => {
  it('shows nothing for a task that left the choice to its agent', () => {
    const { container } = render(<RunSummary task={TASK} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows the CLI and the model endpoint the task chose', () => {
    const task = { ...TASK, cli: 'opencode' as const, model_endpoint_id: 'e-task' }

    render(<RunSummary task={task} endpoints={[ENDPOINT]} />)

    expect(screen.getByText('OpenCode')).toBeInTheDocument()
    expect(screen.getByText('poc-coder via Self-hosted coder')).toBeInTheDocument()
    expect(screen.getAllByText('chosen for this task')).toHaveLength(2)
  })

  it('shows only what the task chose', () => {
    render(<RunSummary task={{ ...TASK, cli: 'jcode' }} endpoints={[ENDPOINT]} />)

    expect(screen.getByText('Jcode')).toBeInTheDocument()
    expect(screen.queryByText('Model')).not.toBeInTheDocument()
  })

  it('says when the endpoint the task chose is no longer defined', () => {
    render(<RunSummary task={{ ...TASK, model_endpoint_id: 'e-gone' }} endpoints={[ENDPOINT]} />)

    expect(screen.getByText('A model endpoint that no longer exists')).toBeInTheDocument()
  })

  it('does not call an endpoint gone while the endpoints are still unknown', () => {
    render(<RunSummary task={{ ...TASK, model_endpoint_id: 'e-task' }} />)

    expect(screen.getByText('Its own model endpoint')).toBeInTheDocument()
  })
})
