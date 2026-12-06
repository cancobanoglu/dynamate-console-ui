export type TaskStatus =
  | 'pending'
  | 'running'
  | 'done'
  | 'failed'
  | 'waiting_human'
  | 'cancelled'

export type TaskKind = 'coding' | 'review' | 'investigation'

export type TaskSource = 'api' | 'slack' | 'rule' | 'console'

export type ReviewSeverity = 'blocking' | 'high' | 'low' | 'positive'

export interface ReviewInlineComment {
  path: string
  line: number
  body: string
  severity: ReviewSeverity
  posted: boolean
  discussion_id?: string | null
  error?: string | null
}

export interface ReviewResult {
  mr_url: string
  summary: string
  inline_comments: ReviewInlineComment[]
  summary_note_id?: string | null
  posted_at?: string | null
  inline_posted: number
  inline_failed: number
}

export function isReviewResult(r: unknown): r is ReviewResult {
  return (
    typeof r === 'object' &&
    r !== null &&
    'mr_url' in r &&
    'inline_comments' in r &&
    Array.isArray((r as ReviewResult).inline_comments)
  )
}

export interface TaskAgentBrief {
  name: string
  slug: string
}

export interface TaskProjectBrief {
  slug: string
  name: string
}

export interface RepositoryBrief {
  id: string
  slug: string
  name: string
  repo_url: string
  default_branch: string
}

export interface TaskContext {
  related_files?: string[]
  acceptance_criteria?: string[]
}

export type TaskResult = ReviewResult | Record<string, unknown>

export type RunEnding = 'completed' | 'failed' | 'timed_out' | 'setup_failed' | 'cli_not_installed'

/** What a task was really run with and what that cost; written once its CLI has ended. */
export interface RunMetrics {
  cli: AgentCli
  /** As the CLI printed it; null: it did not say. */
  cli_version: string | null
  /** The name the CLI asked its model by; null: the CLI's own default. */
  model: string | null
  /** The endpoint as it was when the run started; null: no gateway. */
  model_endpoint: { id: string; name: string; base_url: string; context_window: number | null } | null
  ending: RunEnding
  duration_seconds: number | null
  /** As the CLI reported them; null: not reported. */
  turns: number | null
  input_tokens: number | null
  output_tokens: number | null
}

export interface Task {
  id: string
  title: string
  description?: string | null
  status: TaskStatus
  kind: TaskKind
  source: TaskSource
  repo_url?: string | null
  branch_from: string
  agent?: TaskAgentBrief
  project?: TaskProjectBrief
  repository?: RepositoryBrief | null
  external_ref?: { slack?: TaskExternalRefSlack } & Record<string, unknown> | null
  /** The task's own choice of what runs it; null: as its agent is set up. */
  cli?: AgentCli | null
  model_endpoint_id?: string | null
  parent_task_id?: string | null
  retry_count?: number
  result?: TaskResult | null
  /** null: the task's CLI was never started, or has not ended yet. */
  run_metrics?: RunMetrics | null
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
  kind?: TaskKind
  project_slug?: string | null
  repository_slug?: string | null
  agent_slug?: string | null
  repo_url?: string | null
  branch_from?: string | null
  context?: TaskContext
  external_ref?: Record<string, unknown> | null
  /** The task's own choice of what runs it; left out, its agent's CLI and model stand. */
  cli?: AgentCli
  model_endpoint_id?: string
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

/** Which coding-agent CLI runs an agent. Jcode and OpenCode work only with a model endpoint. */
export type AgentCli = 'claude_code' | 'jcode' | 'opencode'

export interface Agent {
  id: string
  name: string
  slug: string
  description?: string | null
  persona_md: string
  mcp_tools: McpTool[]
  /** The coding-agent CLI that runs the agent. */
  cli: AgentCli
  model: ClaudeModel | null
  /** The model endpoint the agent works with; null = Anthropic's own API. */
  model_endpoint_id: string | null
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
  cli?: AgentCli
  model?: ClaudeModel | null
  model_endpoint_id?: string | null
  max_turns?: number | null
  timeout_seconds?: number | null
  is_active?: boolean
}

export interface AgentUpdateRequest {
  name?: string
  description?: string | null
  persona_md?: string
  mcp_tools?: McpTool[]
  cli?: AgentCli
  model?: ClaudeModel | null
  model_endpoint_id?: string | null
  max_turns?: number | null
  timeout_seconds?: number | null
  is_active?: boolean
}

/** A model behind a gateway (such as LiteLLM) that agents can work with. */
export interface ModelEndpoint {
  id: string
  name: string
  /** The gateway's root address, without /v1. */
  base_url: string
  /** The model name the gateway routes on. */
  model_name: string
  context_window: number | null
  api_key_masked: string
}

export interface ModelEndpointCreateRequest {
  name: string
  base_url: string
  model_name: string
  api_key: string
  context_window?: number | null
}

/** A field that is left out stays as it is; `context_window: null` clears it. */
export interface ModelEndpointUpdateRequest {
  name?: string
  base_url?: string
  model_name?: string
  api_key?: string
  context_window?: number | null
}

export interface ModelEndpointTestResult {
  ok: boolean
  detail: string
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

export interface Repository {
  id: string
  project_id: string
  slug: string
  name: string
  repo_url: string
  default_branch: string
  tech_stack?: string | null
  conventions_md?: string | null
  is_active: boolean
  created_at: string
}

export interface RepositoryCreateRequest {
  slug: string
  name: string
  repo_url: string
  default_branch?: string
  tech_stack?: string | null
  conventions_md?: string | null
}

export interface RepositoryUpdateRequest {
  name?: string
  repo_url?: string
  default_branch?: string
  tech_stack?: string | null
  conventions_md?: string | null
  is_active?: boolean
}

export interface Project {
  id: string
  slug: string
  name: string
  description?: string | null
  conventions_md?: string | null
  is_active: boolean
  created_at: string
  agents: ProjectAgentBrief[]
  connections: ProjectConnectionBrief[]
  repositories: RepositoryBrief[]
}

export interface ProjectCreateRequest {
  name: string
  slug: string
  description?: string | null
  conventions_md?: string | null
  git_connection_id?: string | null
  repositories?: RepositoryCreateRequest[]
}

export interface ProjectUpdateRequest {
  name?: string
  description?: string | null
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

export interface ConnectionIdentity {
  username: string
  name: string
  avatar_url?: string | null
  web_url?: string | null
}

export interface ConnectionTestResult {
  ok: boolean
  detail?: string | null
  identity?: ConnectionIdentity | null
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
  answered_via?: 'slack' | 'ui' | 'api' | null
  answered_by?: string | null
  slack_ts?: string | null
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

export interface SlackMentionTriggerFilter {
  channel_ids?: string[]
  keywords_any?: string[]
  keywords_all?: string[]
  regex?: string
  project_slug?: string
  repository_slug?: string
  agent_slug?: string
  default_kind?: 'coding' | 'review' | 'investigation'
  branch_from?: string
  task_title_template?: string
  task_description_template?: string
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

export interface DailyActivityPoint {
  /** ISO 8601 date string (YYYY-MM-DD), UTC */
  date: string
  done: number
  failed: number
}

export interface ProjectMetrics {
  total_tasks: number
  completed_tasks: number
  failed_tasks: number
  active_tasks: number
  avg_duration_seconds: number | null
  estimated_time_saved_hours: number | null
  estimated_cost_saved_usd: number | null
  /** Actual LLM token cost in USD. Null until backend implements it. */
  token_cost_usd?: number | null
  daily_activity: DailyActivityPoint[]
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
  | 'intake_rule_matched'
  | 'intake_llm_classified'
  | 'intake_clarification_requested'
  | 'intake_clarification_answered'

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

// ---------------------------------------------------------------------------
// Slack-specific types
// ---------------------------------------------------------------------------

export interface SlackIntakeDecision {
  method: 'legacy_slug_parser' | 'automation_rule' | 'llm_classifier' | 'clarification'
  rule_id?: string | null
  rule_name?: string | null
  confidence?: number | null
  reasoning?: string | null
}

export interface TaskExternalRefSlack {
  channel_id: string
  channel_name?: string | null
  thread_ts: string
  user_id?: string | null
  user_name?: string | null
  permalink?: string | null
  raw_text?: string | null
  intake_decision?: SlackIntakeDecision | null
}

export interface ProjectSlackChannel {
  id: string
  project_id: string
  connection_id: string
  channel_id: string
  channel_name?: string | null
  is_default_outbound: boolean
  created_at: string
}

export interface ProjectSlackChannelCreateRequest {
  connection_id: string
  channel_id: string
  channel_name?: string | null
  is_default_outbound?: boolean
}

export interface SlackChannelOption {
  id: string
  name: string
  is_private: boolean
  is_member: boolean
}
