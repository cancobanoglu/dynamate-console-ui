/**
 * What an agent or a task is run with, as the console words it: the coding-agent
 * CLI and the model that CLI talks to.
 */
import type { AgentCli, ModelEndpoint } from '../types'

/** What stands where no model endpoint is chosen. */
export const NO_GATEWAY = 'Anthropic API (no gateway)'

/** The CLIs an agent or a task can run on, and what a form has to know about each. */
export const CLI_OPTIONS: {
  value: AgentCli
  label: string
  description: string
  needsEndpoint: boolean
  limitsTurns: boolean
  /** false: only the platform's own tools reach it, not the MCP tools chosen for the agent */
  getsMcpTools: boolean
}[] = [
  {
    value: 'claude_code',
    label: 'Claude Code',
    description: "Works with Anthropic's API or a model endpoint",
    needsEndpoint: false,
    limitsTurns: true,
    getsMcpTools: true,
  },
  {
    value: 'jcode',
    label: 'Jcode',
    description: 'Works only with a model endpoint',
    needsEndpoint: true,
    limitsTurns: false,
    getsMcpTools: true,
  },
  {
    value: 'opencode',
    label: 'OpenCode',
    description: 'Works only with a model endpoint',
    needsEndpoint: true,
    limitsTurns: false,
    getsMcpTools: false,
  },
  {
    value: 'pi',
    label: 'Pi',
    description: 'Works only with a model endpoint',
    needsEndpoint: true,
    limitsTurns: false,
    getsMcpTools: false,
  },
]

export function cliOption(cli: AgentCli) {
  return CLI_OPTIONS.find((option) => option.value === cli) ?? CLI_OPTIONS[0]
}

/** A model endpoint as lists and choices name it. */
export function endpointLabel(endpoint: ModelEndpoint): string {
  return `${endpoint.model_name} via ${endpoint.name}`
}
