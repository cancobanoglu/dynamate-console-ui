import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { agentsApi, modelEndpointsApi } from '../../lib/api'
import { renderWithProviders } from '../../test/render'
import type { Agent, ModelEndpoint } from '../../types'
import { AgentsPage } from './AgentsPage'

vi.mock('../../lib/api', () => ({
  agentsApi: { list: vi.fn(), create: vi.fn(), update: vi.fn() },
  modelEndpointsApi: { list: vi.fn() },
}))

const agents = vi.mocked(agentsApi)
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

const NO_GATEWAY = 'Anthropic API (no gateway)'

function listed(...items: Agent[]) {
  agents.list.mockResolvedValue({ items, total: items.length })
}

async function openNewAgentForm() {
  fireEvent.click(await screen.findByRole('button', { name: 'New Agent' }))
  fireEvent.change(screen.getByPlaceholderText('e.g. Python Developer'), {
    target: { value: 'Backend Dev' },
  })
  fireEvent.change(screen.getByPlaceholderText('You are an expert Python developer...'), {
    target: { value: 'You write backend code.' },
  })
}

beforeEach(() => {
  listed(BACKEND_DEV)
  models.list.mockResolvedValue({ items: [SELF_HOSTED], total: 1 })
  agents.create.mockResolvedValue(BACKEND_DEV)
  agents.update.mockResolvedValue(BACKEND_DEV)
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('Agents page: the model an agent works with', () => {
  it('shows the model endpoint of an agent on its card', async () => {
    listed({ ...BACKEND_DEV, model_endpoint_id: 'endpoint-1' })

    renderWithProviders(<AgentsPage />)

    expect(await screen.findByText('poc-coder via Self-hosted coder')).toBeInTheDocument()
  })

  it('puts a new agent on the model endpoint that was chosen', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    fireEvent.click(screen.getByRole('button', { name: NO_GATEWAY }))
    fireEvent.click(await screen.findByRole('button', { name: /Self-hosted coder/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create Agent' }))

    await waitFor(() =>
      expect(agents.create).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'backend-dev', model_endpoint_id: 'endpoint-1' })
      )
    )
  })

  it("leaves a new agent on Anthropic's API when no endpoint is chosen", async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    fireEvent.click(screen.getByRole('button', { name: 'Create Agent' }))

    await waitFor(() =>
      expect(agents.create).toHaveBeenCalledWith(
        expect.objectContaining({ model_endpoint_id: null })
      )
    )
  })

  it('offers the Claude model choice only while no endpoint is chosen', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()
    expect(screen.getByText('Leave as default unless this agent needs a specific model')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: NO_GATEWAY }))
    fireEvent.click(await screen.findByRole('button', { name: /Self-hosted coder/ }))

    expect(screen.queryByText('Leave as default unless this agent needs a specific model')).not.toBeInTheDocument()
    expect(screen.getByText("The endpoint's own model is used: poc-coder")).toBeInTheDocument()
  })

  it("moves an agent back to Anthropic's API", async () => {
    listed({ ...BACKEND_DEV, model_endpoint_id: 'endpoint-1' })
    renderWithProviders(<AgentsPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Self-hosted coder' }))
    fireEvent.click(screen.getByRole('button', { name: NO_GATEWAY }))
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() =>
      expect(agents.update).toHaveBeenCalledWith(
        'agent-1',
        expect.objectContaining({ model_endpoint_id: null })
      )
    )
  })

  it('keeps an agent on its endpoint when something else is edited', async () => {
    listed({ ...BACKEND_DEV, model_endpoint_id: 'endpoint-1' })
    renderWithProviders(<AgentsPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() =>
      expect(agents.update).toHaveBeenCalledWith(
        'agent-1',
        expect.objectContaining({ model_endpoint_id: 'endpoint-1' })
      )
    )
  })
})

async function chooseJcode() {
  fireEvent.click(screen.getByRole('button', { name: 'Claude Code' }))
  fireEvent.click(await screen.findByRole('button', { name: /^Jcode/ }))
}

async function chooseOpenCode() {
  fireEvent.click(screen.getByRole('button', { name: 'Claude Code' }))
  fireEvent.click(await screen.findByRole('button', { name: /^OpenCode/ }))
}

describe('Agents page: the CLI an agent runs on', () => {
  it('shows the CLI of an agent on its card', async () => {
    listed({ ...BACKEND_DEV, cli: 'jcode', model_endpoint_id: 'endpoint-1' })

    renderWithProviders(<AgentsPage />)

    expect(await screen.findByText('Jcode')).toBeInTheDocument()
  })

  it('runs a new agent on Claude Code unless another CLI is chosen', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    fireEvent.click(screen.getByRole('button', { name: 'Create Agent' }))

    await waitFor(() =>
      expect(agents.create).toHaveBeenCalledWith(expect.objectContaining({ cli: 'claude_code' }))
    )
  })

  it('puts a new agent on Jcode with the model endpoint that was chosen', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    await chooseJcode()
    fireEvent.click(screen.getByRole('button', { name: 'Choose a model endpoint' }))
    fireEvent.click(await screen.findByRole('button', { name: /Self-hosted coder/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create Agent' }))

    await waitFor(() =>
      expect(agents.create).toHaveBeenCalledWith(
        expect.objectContaining({ cli: 'jcode', model_endpoint_id: 'endpoint-1' })
      )
    )
  })

  it("does not offer Anthropic's API to an agent on Jcode", async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    await chooseJcode()
    fireEvent.click(screen.getByRole('button', { name: 'Choose a model endpoint' }))

    expect(await screen.findByRole('button', { name: /Self-hosted coder/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: NO_GATEWAY })).not.toBeInTheDocument()
    expect(screen.queryByText('Leave as default unless this agent needs a specific model')).not.toBeInTheDocument()
  })

  it('does not save an agent on Jcode that has no model endpoint', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    await chooseJcode()
    fireEvent.click(screen.getByRole('button', { name: 'Create Agent' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Jcode works only with a model endpoint.')
    expect(agents.create).not.toHaveBeenCalled()
  })

  it('says that Jcode cannot limit turns', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()
    expect(screen.queryByText(/cannot limit turns/)).not.toBeInTheDocument()

    await chooseJcode()

    expect(screen.getByText('Jcode cannot limit turns; the timeout is its only limit')).toBeInTheDocument()
  })

  it('puts a new agent on OpenCode with the model endpoint that was chosen', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    await chooseOpenCode()
    fireEvent.click(screen.getByRole('button', { name: 'Choose a model endpoint' }))
    fireEvent.click(await screen.findByRole('button', { name: /Self-hosted coder/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create Agent' }))

    await waitFor(() =>
      expect(agents.create).toHaveBeenCalledWith(
        expect.objectContaining({ cli: 'opencode', model_endpoint_id: 'endpoint-1' })
      )
    )
  })

  it('says that OpenCode cannot limit turns', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    await chooseOpenCode()

    expect(screen.getByText('OpenCode cannot limit turns; the timeout is its only limit')).toBeInTheDocument()
  })

  it('says that the MCP tools chosen for an agent are not passed on to OpenCode', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()
    expect(screen.queryByText(/not passed on/)).not.toBeInTheDocument()

    await chooseOpenCode()

    expect(
      screen.getByText("OpenCode gets the platform's own tools only; the tools chosen here are not passed on to it yet")
    ).toBeInTheDocument()
  })

  it('puts a new agent on Pi and says what does not reach it', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    fireEvent.click(screen.getByRole('button', { name: 'Claude Code' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Pi/ }))
    expect(screen.getByText('Pi cannot limit turns; the timeout is its only limit')).toBeInTheDocument()
    expect(
      screen.getByText("Pi gets the platform's own tools only; the tools chosen here are not passed on to it yet")
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Choose a model endpoint' }))
    fireEvent.click(await screen.findByRole('button', { name: /Self-hosted coder/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create Agent' }))

    await waitFor(() =>
      expect(agents.create).toHaveBeenCalledWith(
        expect.objectContaining({ cli: 'pi', model_endpoint_id: 'endpoint-1' })
      )
    )
  })

  it("keeps an agent's CLI when something else is edited", async () => {
    listed({ ...BACKEND_DEV, cli: 'jcode', model_endpoint_id: 'endpoint-1' })
    renderWithProviders(<AgentsPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() =>
      expect(agents.update).toHaveBeenCalledWith('agent-1', expect.objectContaining({ cli: 'jcode' }))
    )
  })
})

describe('Agents page: the tools an agent gets', () => {
  it('does not offer the git servers, whose work the platform does itself', async () => {
    renderWithProviders(<AgentsPage />)
    await openNewAgentForm()

    expect(screen.getByRole('checkbox', { name: /Filesystem/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Slack/ })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /GitHub|GitLab/ })).not.toBeInTheDocument()
  })
})
