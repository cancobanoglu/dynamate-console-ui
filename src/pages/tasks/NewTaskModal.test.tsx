import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { agentsApi, modelEndpointsApi, projectsApi, tasksApi } from '../../lib/api'
import { renderWithProviders } from '../../test/render'
import type { Agent, ModelEndpoint, Task } from '../../types'
import { NewTaskModal } from './NewTaskModal'

vi.mock('../../lib/api', () => ({
  tasksApi: { create: vi.fn() },
  agentsApi: { list: vi.fn() },
  projectsApi: { list: vi.fn() },
  modelEndpointsApi: { list: vi.fn() },
}))

const tasks = vi.mocked(tasksApi)
const agents = vi.mocked(agentsApi)
const projects = vi.mocked(projectsApi)
const models = vi.mocked(modelEndpointsApi)

const SELF_HOSTED: ModelEndpoint = {
  id: 'endpoint-1',
  name: 'Self-hosted coder',
  base_url: 'http://litellm.internal:4000',
  model_name: 'poc-coder',
  context_window: 128000,
  api_key_masked: 'sk-ga****6789',
}

const BACKEND_DEV: Agent = {
  id: 'agent-1',
  name: 'Backend Dev',
  slug: 'backend-dev',
  description: 'Owns the API',
  persona_md: 'You write backend code.',
  mcp_tools: [],
  cli: 'claude_code',
  model: null,
  model_endpoint_id: null,
  max_turns: null,
  timeout_seconds: null,
  manual_baseline_minutes: null,
  is_active: true,
  created_at: '2026-12-01T10:00:00Z',
}

const CREATED = { id: 'task-1' } as Task

/** The shape axios gives a response the server refused. */
function refusal(status: number, detail: string) {
  return { isAxiosError: true, response: { status, data: { detail } } }
}

function listed(...items: Agent[]) {
  agents.list.mockResolvedValue({ items, total: items.length })
}

async function describeTaskFor(agentName: RegExp) {
  fireEvent.change(screen.getByPlaceholderText('e.g. Add pagination to user list'), {
    target: { value: 'Add a health endpoint' },
  })
  fireEvent.click(await screen.findByRole('button', { name: agentName }))
}

async function openAdvancedOptions() {
  fireEvent.click(screen.getByRole('button', { name: 'Advanced options' }))
  // The models are asked for when the form opens; wait until they are offered.
  await screen.findByRole('option', { name: 'poc-coder via Self-hosted coder' })
}

beforeEach(() => {
  listed(BACKEND_DEV)
  projects.list.mockResolvedValue({ items: [], total: 0 })
  models.list.mockResolvedValue({ items: [SELF_HOSTED], total: 1 })
  tasks.create.mockResolvedValue(CREATED)
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('New task form: what the task is run with', () => {
  it('leaves the CLI and the model to the agent unless they are chosen', async () => {
    renderWithProviders(<NewTaskModal open onClose={vi.fn()} />)
    await describeTaskFor(/Backend Dev/)

    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }))

    await waitFor(() => expect(tasks.create).toHaveBeenCalled())
    const sent = tasks.create.mock.calls[0][0]
    expect(sent.agent_slug).toBe('backend-dev')
    expect(sent.cli).toBeUndefined()
    expect(sent.model_endpoint_id).toBeUndefined()
  })

  it.each(['opencode', 'pi'])('sends the CLI (%s) and the model chosen for this task', async (cli) => {
    renderWithProviders(<NewTaskModal open onClose={vi.fn()} />)
    await describeTaskFor(/Backend Dev/)
    await openAdvancedOptions()

    fireEvent.change(screen.getByLabelText('CLI'), { target: { value: cli } })
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'endpoint-1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }))

    await waitFor(() =>
      expect(tasks.create).toHaveBeenCalledWith(
        expect.objectContaining({ cli, model_endpoint_id: 'endpoint-1' })
      )
    )
  })

  it('says what the chosen agent runs with where nothing else is chosen', async () => {
    listed({ ...BACKEND_DEV, cli: 'jcode', model_endpoint_id: 'endpoint-1' })
    renderWithProviders(<NewTaskModal open onClose={vi.fn()} />)
    await describeTaskFor(/Backend Dev/)
    await openAdvancedOptions()

    expect(screen.getByRole('option', { name: 'As the agent: Jcode' })).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'As the agent: poc-coder via Self-hosted coder' })
    ).toBeInTheDocument()
  })

  it("says that an agent without a model endpoint runs on Anthropic's API", async () => {
    renderWithProviders(<NewTaskModal open onClose={vi.fn()} />)
    await describeTaskFor(/Backend Dev/)
    await openAdvancedOptions()

    expect(screen.getByRole('option', { name: 'As the agent: Claude Code' })).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'As the agent: Anthropic API (no gateway)' })
    ).toBeInTheDocument()
  })

  it("does not call an agent's model endpoint Anthropic's API before the models are known", async () => {
    listed({ ...BACKEND_DEV, model_endpoint_id: 'endpoint-1' })
    models.list.mockResolvedValue({ items: [], total: 0 })
    renderWithProviders(<NewTaskModal open onClose={vi.fn()} />)
    await describeTaskFor(/Backend Dev/)

    fireEvent.click(screen.getByRole('button', { name: 'Advanced options' }))

    expect(screen.getByRole('option', { name: 'As the agent: its model endpoint' })).toBeInTheDocument()
  })

  it('shows the reason when the server refuses the task, and keeps the form open', async () => {
    tasks.create.mockRejectedValue(
      refusal(422, 'Jcode works only with a model endpoint. Choose one for the task, or give its agent one.')
    )
    renderWithProviders(<NewTaskModal open onClose={vi.fn()} />)
    await describeTaskFor(/Backend Dev/)
    await openAdvancedOptions()

    fireEvent.change(screen.getByLabelText('CLI'), { target: { value: 'jcode' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Jcode works only with a model endpoint')
    expect(screen.getByRole('button', { name: 'Create Task' })).toBeInTheDocument()
  })
})
