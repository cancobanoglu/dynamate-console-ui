import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { modelEndpointsApi } from '../../lib/api'
import { renderWithProviders } from '../../test/render'
import type { ModelEndpoint } from '../../types'
import { ModelsPage } from './ModelsPage'

vi.mock('../../lib/api', () => ({
  modelEndpointsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    test: vi.fn(),
  },
}))

const api = vi.mocked(modelEndpointsApi)

const SELF_HOSTED: ModelEndpoint = {
  id: 'endpoint-1',
  name: 'Self-hosted coder',
  base_url: 'http://litellm.internal:4000',
  model_name: 'poc-coder',
  context_window: 128000,
  api_key_masked: 'sk-ga****6789',
}

/** The shape axios gives a response the server refused. */
function refusal(status: number, detail: string) {
  return { isAxiosError: true, response: { status, data: { detail } } }
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function fillNewModelForm(overrides: Record<string, string> = {}) {
  const values = {
    Name: 'Self-hosted coder',
    'Gateway address': 'http://litellm.internal:4000',
    'Model name': 'poc-coder',
    'Gateway key': 'sk-gateway-key',
    'Context window (tokens)': '128000',
    ...overrides,
  }
  for (const [label, value] of Object.entries(values)) type(label, value)
}

async function theModel(name = 'Self-hosted coder') {
  return within(await screen.findByRole('listitem', { name }))
}

beforeEach(() => {
  api.list.mockResolvedValue({ items: [SELF_HOSTED], total: 1 })
  vi.stubGlobal('confirm', vi.fn(() => true))
})

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('Models page', () => {
  it('lists each model with its gateway, model name, context window and masked key', async () => {
    renderWithProviders(<ModelsPage />)

    const model = await theModel()

    expect(model.getByText('poc-coder')).toBeInTheDocument()
    expect(model.getByText('http://litellm.internal:4000')).toBeInTheDocument()
    expect(model.getByText('128,000 tokens')).toBeInTheDocument()
    expect(model.getByText('sk-ga****6789')).toBeInTheDocument()
  })

  it('invites to add the first model when none is defined', async () => {
    api.list.mockResolvedValue({ items: [], total: 0 })

    renderWithProviders(<ModelsPage />)

    expect(await screen.findByText('No models defined')).toBeInTheDocument()
  })

  describe('adding a model', () => {
    it('sends what was typed and lists the models again', async () => {
      api.create.mockResolvedValue(SELF_HOSTED)
      renderWithProviders(<ModelsPage />)
      await theModel()

      fireEvent.click(screen.getByRole('button', { name: 'New Model' }))
      fillNewModelForm()
      fireEvent.click(screen.getByRole('button', { name: 'Add Model' }))

      await waitFor(() =>
        expect(api.create).toHaveBeenCalledWith({
          name: 'Self-hosted coder',
          base_url: 'http://litellm.internal:4000',
          model_name: 'poc-coder',
          api_key: 'sk-gateway-key',
          context_window: 128000,
        })
      )
      await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2))
      expect(screen.queryByRole('button', { name: 'Add Model' })).not.toBeInTheDocument()
    })

    it('sends no context window when that field is left empty', async () => {
      api.create.mockResolvedValue(SELF_HOSTED)
      renderWithProviders(<ModelsPage />)

      fireEvent.click(screen.getByRole('button', { name: 'New Model' }))
      fillNewModelForm({ 'Context window (tokens)': '' })
      fireEvent.click(screen.getByRole('button', { name: 'Add Model' }))

      await waitFor(() =>
        expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ context_window: null }))
      )
    })

    it('asks for the name, address, model name and key before sending anything', async () => {
      renderWithProviders(<ModelsPage />)

      fireEvent.click(screen.getByRole('button', { name: 'New Model' }))
      fireEvent.click(screen.getByRole('button', { name: 'Add Model' }))

      expect(await screen.findByText('Name is required')).toBeInTheDocument()
      expect(screen.getByText('Gateway address is required')).toBeInTheDocument()
      expect(screen.getByText('Model name is required')).toBeInTheDocument()
      expect(screen.getByText('Gateway key is required')).toBeInTheDocument()
      expect(api.create).not.toHaveBeenCalled()
    })

    it('shows the reason when the server refuses the model, and keeps the form open', async () => {
      api.create.mockRejectedValue(
        refusal(422, "The address must be the gateway's root, without /v1: each agent CLI adds its own API path.")
      )
      renderWithProviders(<ModelsPage />)

      fireEvent.click(screen.getByRole('button', { name: 'New Model' }))
      fillNewModelForm({ 'Gateway address': 'http://litellm.internal:4000/v1' })
      fireEvent.click(screen.getByRole('button', { name: 'Add Model' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('without /v1')
      expect(screen.getByRole('button', { name: 'Add Model' })).toBeInTheDocument()
    })
  })

  describe('editing a model', () => {
    it('starts from the stored values, with the key field empty', async () => {
      renderWithProviders(<ModelsPage />)

      fireEvent.click((await theModel()).getByRole('button', { name: 'Edit' }))

      expect(screen.getByLabelText('Name')).toHaveValue('Self-hosted coder')
      expect(screen.getByLabelText('Gateway address')).toHaveValue('http://litellm.internal:4000')
      expect(screen.getByLabelText('Model name')).toHaveValue('poc-coder')
      expect(screen.getByLabelText('Context window (tokens)')).toHaveValue(128000)
      expect(screen.getByLabelText('Gateway key')).toHaveValue('')
    })

    it('keeps the stored key when the key field is left empty', async () => {
      api.update.mockResolvedValue(SELF_HOSTED)
      renderWithProviders(<ModelsPage />)

      fireEvent.click((await theModel()).getByRole('button', { name: 'Edit' }))
      type('Model name', 'poc-coder-v2')
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

      await waitFor(() =>
        expect(api.update).toHaveBeenCalledWith('endpoint-1', {
          name: 'Self-hosted coder',
          base_url: 'http://litellm.internal:4000',
          model_name: 'poc-coder-v2',
          context_window: 128000,
        })
      )
    })

    it('replaces the key when a new one is typed', async () => {
      api.update.mockResolvedValue(SELF_HOSTED)
      renderWithProviders(<ModelsPage />)

      fireEvent.click((await theModel()).getByRole('button', { name: 'Edit' }))
      type('Gateway key', 'sk-rotated')
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

      await waitFor(() =>
        expect(api.update).toHaveBeenCalledWith(
          'endpoint-1',
          expect.objectContaining({ api_key: 'sk-rotated' })
        )
      )
    })

    it('clears the context window when that field is emptied', async () => {
      api.update.mockResolvedValue(SELF_HOSTED)
      renderWithProviders(<ModelsPage />)

      fireEvent.click((await theModel()).getByRole('button', { name: 'Edit' }))
      type('Context window (tokens)', '')
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

      await waitFor(() =>
        expect(api.update).toHaveBeenCalledWith(
          'endpoint-1',
          expect.objectContaining({ context_window: null })
        )
      )
    })
  })

  describe('testing a model', () => {
    it('shows what the gateway answered', async () => {
      api.test.mockResolvedValue({ ok: true, detail: 'poc-coder answered through http://litellm.internal:4000.' })
      renderWithProviders(<ModelsPage />)
      const model = await theModel()

      fireEvent.click(model.getByRole('button', { name: 'Test' }))

      expect(await model.findByRole('status')).toHaveTextContent('poc-coder answered through')
      expect(api.test).toHaveBeenCalledWith('endpoint-1')
    })

    it('shows the reason when the model does not answer', async () => {
      api.test.mockResolvedValue({ ok: false, detail: 'The gateway answered HTTP 401: invalid x-api-key' })
      renderWithProviders(<ModelsPage />)
      const model = await theModel()

      fireEvent.click(model.getByRole('button', { name: 'Test' }))

      expect(await model.findByRole('alert')).toHaveTextContent('HTTP 401: invalid x-api-key')
    })

    it('says so when the platform itself could not be asked', async () => {
      api.test.mockRejectedValue(new Error('Network Error'))
      renderWithProviders(<ModelsPage />)
      const model = await theModel()

      fireEvent.click(model.getByRole('button', { name: 'Test' }))

      expect(await model.findByRole('alert')).toHaveTextContent('The test could not be run')
    })
  })

  describe('deleting a model', () => {
    it('deletes after confirmation and lists the models again', async () => {
      api.delete.mockResolvedValue(undefined)
      renderWithProviders(<ModelsPage />)

      fireEvent.click((await theModel()).getByRole('button', { name: 'Delete' }))

      await waitFor(() => expect(api.delete).toHaveBeenCalledWith('endpoint-1'))
      await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2))
    })

    it('does nothing when the confirmation is declined', async () => {
      vi.stubGlobal('confirm', vi.fn(() => false))
      renderWithProviders(<ModelsPage />)

      fireEvent.click((await theModel()).getByRole('button', { name: 'Delete' }))

      expect(api.delete).not.toHaveBeenCalled()
    })

    it('names the agents that still use a model that cannot be deleted', async () => {
      api.delete.mockRejectedValue(
        refusal(409, "'Self-hosted coder' is the model of these agents: Backend Dev. Give them another model first.")
      )
      renderWithProviders(<ModelsPage />)
      const model = await theModel()

      fireEvent.click(model.getByRole('button', { name: 'Delete' }))

      expect(await model.findByRole('alert')).toHaveTextContent('Backend Dev')
    })
  })
})
