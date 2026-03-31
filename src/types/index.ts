export type TaskStatus =
  | 'pending'
  | 'running'
  | 'done'
  | 'failed'
  | 'waiting_human'
  | 'cancelled'

export type TaskSource = 'api' | 'slack' | 'rule' | 'console'

export interface TaskAgentBrief {
  name: string
  slug: string
}

export interface TaskProjectBrief {
  slug: string
  name: string
}

export interface TaskContext {
  related_files?: string[]
  acceptance_criteria?: string[]
}

export interface Task {
  id: string
  title: string
  description?: string | null
  status: TaskStatus
  source: TaskSource
  repo_url?: string | null
  branch_from: string
  agent?: TaskAgentBrief
  project?: TaskProjectBrief
  external_ref?: Record<string, unknown> | null
  parent_task_id?: string | null
  retry_count?: number
  result?: Record<string, unknown> | null
  error?: string | null
  context?: TaskContext
  created_at: string
  started_at?: string | null
  completed_at?: string | null
  stream_url?: string | null
}

export interface TaskCreateRequest {
  title: string
  description?: string | null
  project_slug?: string | null
  agent_slug?: string | null
  repo_url?: string | null
  branch_from?: string | null
  context?: TaskContext
  external_ref?: Record<string, unknown> | null
}

export type ClaudeModel =
  | 'claude-opus-4-5'
  | 'claude-sonnet-4-6'
  | 'claude-sonnet-4-5'
  | 'claude-haiku-4-5'
  | 'claude-opus-4'
  | 'claude-sonnet-4'
  | 'claude-3-5-sonnet-20241022'
  | 'claude-3-5-haiku-20241022'
  | 'claude-3-opus-20240229'

export type McpTool = 'gitlab' | 'github' | 'filesystem' | 'slack'

export interface Agent {
  id: string
  name: string
  slug: string
  description?: string | null
  persona_md: string
  mcp_tools: McpTool[]
  model: ClaudeModel | null
  max_turns: number | null
  timeout_seconds: number | null
  is_active: boolean
  created_at: string
}

export interface AgentCreateRequest {
  name: string
  slug: string
  description?: string | null
  persona_md: string
  mcp_tools?: McpTool[]
  model?: ClaudeModel | null
  max_turns?: number | null
  timeout_seconds?: number | null
  is_active?: boolean
}

export interface AgentUpdateRequest {
  name?: string
  description?: string | null
  persona_md?: string
  mcp_tools?: McpTool[]
  model?: ClaudeModel | null
  max_turns?: number | null
  timeout_seconds?: number | null
  is_active?: boolean
}

export interface ProjectAgentBrief {
  id: string
  name: string
  slug: string
  role: string
}

export interface ProjectConnectionBrief {
  purpose: string
  connection_id: string
  label: string
  provider: string
}

export interface Project {
  id: string
  slug: string
  name: string
  repo_url: string
  default_branch: string
  tech_stack?: string | null
  conventions_md?: string | null
  is_active: boolean
  created_at: string
  agents: ProjectAgentBrief[]
  connections: ProjectConnectionBrief[]
}

export interface ProjectCreateRequest {
  name: string
  slug: string
  repo_url: string
  default_branch?: string
  tech_stack?: string | null
  conventions_md?: string | null
  git_connection_id?: string | null
}

export interface ProjectUpdateRequest {
  name?: string
  repo_url?: string
  default_branch?: string
  tech_stack?: string | null
  conventions_md?: string | null
  is_active?: boolean
}

export type ConnectionProvider =
  | 'gitlab'
  | 'github'
  | 'bitbucket'
  | 'slack'
  | 'discord'
  | 'jira'
  | 'linear'

export type ConnectionPurpose = 'git' | 'notification' | 'issue_tracker'

export interface Connection {
  id: string
  provider: ConnectionProvider
  label: string
  config: Record<string, unknown>
  credentials_masked: Record<string, unknown>
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ConnectionCreateRequest {
  provider: ConnectionProvider
  label: string
  config?: Record<string, unknown>
  credentials: Record<string, unknown>
  is_default?: boolean
}

export interface ConnectionUpdateRequest {
  label?: string
  config?: Record<string, unknown>
  credentials?: Record<string, unknown>
  is_default?: boolean
  is_active?: boolean
}

export interface ConnectionTestResult {
  ok: boolean
  detail?: string | null
}

export interface ProjectConnectionItem {
  purpose: ConnectionPurpose
  connection_id: string
}

export interface ProjectConnectionResponse {
  purpose: string
  connection_id: string
  connection_label: string
  connection_provider: string
}

export interface Checkpoint {
  id: string
  task_id: string
  question: string
  context?: string | null
  answer?: string | null
  status: 'pending' | 'answered' | 'timeout'
  created_at: string
  answered_at?: string | null
  timeout_at?: string | null
}

export interface AutomationRule {
  id: string
  workspace_id: string
  name: string
  trigger_type: string
  trigger_filter: Record<string, unknown>
  agent_id?: string | null
  task_template?: string | null
  priority: number
  is_active: boolean
  created_at: string
}

export interface RuleCreateRequest {
  name: string
  trigger_type: string
  trigger_filter?: Record<string, unknown>
  agent_id?: string | null
  task_template?: string | null
  priority?: number
  is_active?: boolean
}

export interface RuleUpdateRequest {
  name?: string
  trigger_type?: string
  trigger_filter?: Record<string, unknown>
  agent_id?: string | null
  task_template?: string | null
  priority?: number
  is_active?: boolean
}

export interface SetupConnectionSource {
  provider: string
  label: string
  is_default: boolean
}

export interface SetupStatus {
  git: {
    configured: boolean
    connections: SetupConnectionSource[]
  }
  slack: {
    configured: boolean
    connections: SetupConnectionSource[]
  }
  claude_code: {
    path: string
    max_turns: number
    timeout_seconds: number
  }
  database: { configured: boolean }
  redis: { configured: boolean }
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
}

export interface ApiError {
  detail: string | { msg: string; loc: string[] }[]
}

// SSE Log Stream types

export type LogAction =
  | 'task_started'
  | 'workspace_preparing'
  | 'workspace_ready'
  | 'agent_running'
  | 'agent_progress'
  | 'agent_tool_use'
  | 'checkpoint_created'
  | 'checkpoint_answered'
  | 'checkpoint_timeout'
  | 'task_completed'
  | 'task_failed'
  | 'task_error'

export interface SSELogEvent {
  type: 'log'
  action: LogAction
  label?: string
  detail: Record<string, unknown> | null
  timestamp: string
}

export interface SSEStatusEvent {
  type: 'status'
  status: TaskStatus
  timestamp: string
  result?: Record<string, unknown>
  error?: string
}

export interface SSEDoneEvent {
  type: 'done'
  status: 'done' | 'failed' | 'cancelled'
}

export interface SSEErrorEvent {
  type: 'error'
  message: string
}

export type SSEEvent = SSELogEvent | SSEStatusEvent | SSEDoneEvent | SSEErrorEvent
