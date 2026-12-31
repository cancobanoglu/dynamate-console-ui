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
  /** Set on review tasks: the evidence the agent was given, and what it reviewed. */
  pull_request?: {
    number?: number
    title?: string
    source_branch?: string
    target_branch?: string
    author?: string
    head_sha?: string
    web_url?: string
  }
  impact?: {
    primary?: Array<Record<string, unknown>>
    direct_consumers?: Array<Record<string, unknown>>
    transitive_consumers?: Array<Record<string, unknown>>
  }
  policy?: {
    risk?: string
    ai_may_approve?: boolean
    blockers?: Array<{ code?: string; message?: string }>
    signals?: string[]
  }
  changed_files?: string[]
}

export type TaskResult = ReviewResult | Record<string, unknown>

export type RunEnding = 'completed' | 'failed' | 'timed_out' | 'cancelled' | 'setup_failed' | 'cli_not_installed'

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

/** What a task's run actually changed, captured against the base branch
 * before the workspace was cleaned away. */
export interface TaskChanges {
  base: string
  stat: string
  diff: string
  truncated: boolean
}

/** Files a run left that the repository ignores, by name: a build leaves the same ones in every project. */
export interface IgnoredNames {
  names: { name: string; count: number }[]
  /** How many more names there are. */
  more: number
}

/** The agent's files, kept on the machine that ran the task because they are nowhere else as a whole. */
export interface KeptWork {
  folder: string
  until: string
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

export type McpTool = 'filesystem' | 'slack'

/** Which coding-agent CLI runs an agent. All but Claude Code work only with a model endpoint. */
export type AgentCli = 'claude_code' | 'jcode' | 'opencode' | 'pi'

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
  /** How long this work takes a person, in minutes. Feeds the saved-time figure. */
  manual_baseline_minutes: number | null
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
  manual_baseline_minutes?: number | null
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
  manual_baseline_minutes?: number | null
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
  /** The team's own words on what this repository is for — leads the embedding. */
  description?: string | null
  /** Generated from scanned evidence; never hand-typed. */
  summary?: string | null
  summarized_at?: string | null
  /** Whether the semantic index holds this repository. */
  indexed?: boolean
  is_active: boolean
  created_at: string
  /** What this repository does for the platform beyond holding code. */
  roles?: string[]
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
  roles?: string[]
  description?: string | null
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
  | 'azure_devops'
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
  | 'task_result_amended'
  | 'run_stopped'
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

export type EvidenceClass = 'FACT' | 'POLICY' | 'AI_ASSESSMENT'

export interface EvidenceItem {
  id?: string
  class?: EvidenceClass | string
  class_?: EvidenceClass | string
  path?: string | null
  excerpt?: string | null
  citation?: string | null
  extractor?: string | null
  metadata?: Record<string, unknown>
}

export interface SystemScan {
  id: string
  status: string
  trigger?: string
  scanner_version?: string
  input_fingerprint?: string | null
  stats?: Record<string, unknown>
  error?: string | null
  created_at?: string
  completed_at?: string | null
  freshness?: string
}

export interface SystemEntity {
  id: string
  stable_key: string
  kind: string
  name: string
  qualified_name?: string | null
  path?: string | null
  repository_id?: string | null
  attributes?: Record<string, unknown>
  class?: EvidenceClass | string
  depth?: number
  evidence?: EvidenceItem[]
}

export interface CurrentSystem {
  status: string
  snapshot: SystemScan | null
  entity_count?: number
  relationship_count?: number
  repositories?: Array<{
    repository_id: string
    commit_sha: string
    requested_ref?: string
  }>
  entities?: SystemEntity[]
  /** A scan being built right now, separate from the published snapshot. */
  active_scan?: ActiveScan | null
  /** Scans left in a running status that nothing is working on. */
  abandoned_scans?: Array<{ id: string; status: string; created_at: string }>
}

export interface DependencyModule {
  id: string
  stable_key: string
  kind: string
  name: string
  qualified_name?: string | null
  path?: string | null
  attributes?: Record<string, unknown>
}

export interface PullRequestSummary {
  id: string
  provider: string
  number: string
  url?: string | null
  title?: string | null
  state?: string
  base_sha?: string
  head_sha?: string
  source_branch?: string
  target_branch?: string
}

export interface PullRequestAnalysis {
  id: string
  status: string
  changed_entities?: SystemEntity[]
  deterministic_findings?: Record<string, unknown>
  policy_result?: {
    risk?: string
    signals?: string[]
    blockers?: Array<Record<string, unknown>>
    tests?: Record<string, Array<Record<string, unknown>>>
    ai_may_approve?: boolean
    class?: string
  }
  ai_assessment?: Record<string, unknown> | null
  created_at?: string
}

export interface ChangeSet {
  id: string
  title: string
  objective?: string | null
  status: string
  stale?: boolean
  work_item_ref?: string | null
  items: Array<{
    id: string
    repository_id: string
    /** Resolved server-side so a plan reads as repositories, not foreign keys. */
    repository_slug?: string | null
    repository_name?: string | null
    default_branch?: string | null
    status: string
    pinned_sha?: string | null
    task_id?: string | null
    pull_request_id?: string | null
    pull_request?: {
      number: number
      title: string
      url: string
      target_branch: string
      head_sha: string
    } | null
  }>
  steps: Array<{
    step_index: number
    title: string
    reason?: string
    blockers?: unknown[]
    evidence?: EvidenceItem[]
  }>
}

export interface ReleaseRecord {
  id: string
  project_id: string
  name: string
  candidate?: string | null
  environment?: string | null
  status: string
  artifacts: Array<{
    service_key: string
    source_sha?: string | null
    image?: string | null
    digest?: string | null
    bom?: string | null
  }>
  customers: Array<{
    customer_name: string
    delivered_version?: string | null
    running_version?: string | null
    environment?: string | null
  }>
  manifests: Array<{ path: string; content_hash: string }>
}

export interface ReadinessResult {
  status: 'PASS' | 'BLOCK' | 'UNKNOWN' | string
  risk?: string
  blockers?: Array<Record<string, unknown>>
  reasons?: string[]
  artifact_count?: number
  customer_count?: number
  /** Cut from commits the published snapshot had not scanned. */
  unscanned_services?: string[]
  class?: string
  note?: string
}

/** One SystemEvidence row the engine actually read while answering. */
export interface CopilotCitation {
  id: string
  class: EvidenceClass | string
  path?: string | null
  excerpt?: string | null
  /** "path:start-end", ready to display. */
  citation?: string | null
  /** Where this can be opened on the provider — a file, a commit, a build, a PR. */
  url?: string | null
  extractor?: string
  metadata?: Record<string, unknown>
}

export interface CopilotFact {
  statement: string
  class: 'FACT' | 'POLICY' | string
  /** Which tool produced this claim. Absent on deterministic-fallback answers. */
  source_tool?: string
  payload?: unknown
}

export interface CopilotAssessment {
  statement: string
  class: 'AI_ASSESSMENT' | string
  confidence?: number
}

/** Engine output with no dedicated CopilotMessage column, persisted on `meta`. */
export interface CopilotMessageMeta {
  unanswered?: string[]
  followups?: string[]
  tool_calls?: Array<{ tool: string; input?: unknown; ok?: boolean; error?: string }>
  model?: string | null
  prompt_version?: string | null
  usage?: Record<string, number>
  degraded?: boolean
}

export interface CopilotThreadMessage {
  role: string
  content: string
  facts?: CopilotFact[]
  assessments?: CopilotAssessment[]
  citations?: CopilotCitation[]
  meta?: CopilotMessageMeta
  created_at?: string
}

/**
 * What the copilot reports while it is working.
 *
 * `done` carries exactly what the non-streaming endpoint returns, so a client
 * that only cares about the answer can ignore everything before it.
 */
/** Settings that belong to the workspace, not to one project. */
/** Where a change stands, computed from recorded evidence — never stored. */
export interface ChangeLifecycle {
  class: string
  state: string
  reached: Array<{ state: string; at: string | null; evidence: string }>
  /** The full §46 road in order, so the strip and the computation cannot disagree. */
  road?: Array<{ state: string; observable: boolean; phase?: string | null }>
  not_yet_observable: Array<{ state: string; arrives: string }>
  note: string
}

export interface LifecycleTimelineEntry {
  kind: string
  actor: string | null
  occurred_at: string
  evidence: Record<string, unknown>
}

export interface WorkItemSummary {
  id: string
  provider: string
  external_id: string
  title: string
  description: string | null
  status: string | null
  url: string | null
  assignee: string | null
  priority?: string | null
  synced_at?: string | null
  change_set_ids?: string[]
  extra?: { issue_type?: string | null; reporter?: string | null; parent?: string | null } & Record<string, unknown>
}

/** Two proposers (words and meaning), one decider (the graph). */
export interface SuggestChangeReport {
  class: string
  work_item: string
  proposals?: Array<{ source: string; value: string; score?: number }>
  semantic_note?: string | null
  resolved_seeds?: string[]
  repositories: Array<{
    repository_id: string | null
    slug: string | null
    depth: number
    role?: 'target' | 'consumer'
    preselect?: boolean
    proposed_by?: string[]
    modules?: string[]
  }>
  applications?: Array<{ name: string | null; repository_id: string | null }>
  why: string
}

export interface ChangeSetDetailPayload extends ChangeSet {
  lifecycle?: ChangeLifecycle
  timeline?: LifecycleTimelineEntry[]
  work_item?: WorkItemSummary | null
  ci?: {
    available: boolean
    reason?: string
    by_pull_request?: Record<string, { status?: string | null; url?: string | null }>
  }
  /** DEV verification per pull request number — the latest word about its current head. */
  verifications?: Record<string, VerificationRecord>
  ready_for_dev?: ReadyForDevState | null
}

/** The latest Ready-for-DEV operation on a change: the AI proposes, a person
 * approves at a checkpoint, and only then anything runs (§16, §53). */
export interface ReadyForDevState {
  task_id: string
  status: string
  resolution?: string | null
  proposal?: {
    environment?: string
    basis?: string | null
    class?: string
    services: Array<{
      service_key: string
      definition_id: number
      definition_name: string
      source_branch: string
    }>
    skipped?: string[]
    why?: string
  } | null
  queued?: Array<{ service_key: string; build_id: number; url: string }> | null
  failed?: Array<{ service_key: string; error: string }> | null
  checkpoint?: {
    id: string
    status: string
    question: string
    context?: string | null
    answer?: string | null
    answered_by?: string | null
  } | null
}

/** What of a change is actually on DEV — direct diffs are FACT, consumer
 * build-time ordering is INFERENCE, and the two never mix. */
export interface DevObservationReport {
  class: string
  environment: string
  direct: Array<{
    pull_request: number | null
    target_branch?: string | null
    repository?: string | null
    service_key?: string
    deployed_sha?: string | null
    build_id?: number | null
    included: boolean | null
    why: string
    class: string
  }>
  transitive: {
    class: string
    seeds: string[]
    build_branch?: string | null
    merged_at?: string | null
    anchored_to?: number[]
    consumers_on_environment: number
    looked_up: number
    lookup_cap: number
    items: Array<{
      service_key: string
      build_id?: number | null
      deployed_sha?: string | null
      includes_change: boolean | null
      build_finished_at?: string
      why: string
    }>
    why: string
  } | null
  recorded: number
  unknowns: Array<{ what: string; why: string }>
  note: string
}

export interface WorkspaceSettings {
  id: string
  name: string
  slug: string
  /** Used for any agent with no baseline of its own. */
  default_manual_baseline_minutes: number | null
  developer_hourly_rate_usd: number | null
}

export type CopilotStreamEvent =
  | { type: 'status'; phase: 'grounding' | 'thinking'; step?: number }
  | { type: 'context'; anchor: string; title: string }
  | { type: 'tool'; name: string }
  | { type: 'tool_result'; name: string; ok: boolean }
  | { type: 'answer_delta'; text: string }
  | { type: 'degraded'; reason: string }
  | ({ type: 'done' } & CopilotAnswer)
  | { type: 'error'; message: string }

export interface CopilotAnswer {
  conversation_id: string
  snapshot_id?: string | null
  can_mutate: boolean
  answer: string
  facts: CopilotFact[]
  assessments: CopilotAssessment[]
  citations?: CopilotCitation[]
  /** Parts of the question the snapshot could not answer, and what would close the gap. */
  unanswered?: string[]
  followups?: string[]
  tool_calls?: Array<{ tool: string; input?: unknown; ok?: boolean; error?: string }>
  model?: string | null
  prompt_version?: string | null
  usage?: Record<string, number>
  /** True when the LLM engine was unavailable and a keyword router answered instead. */
  degraded?: boolean
  messages?: CopilotThreadMessage[]
  /** Why the model did not run, when it did not. */
  degraded_reason?: string | null
}

export interface CopilotConversationSummary {
  id: string
  scope_type: string
  scope_id?: string | null
  snapshot_id?: string | null
  created_at: string
  message_count: number
  title?: string | null
}

export interface HotfixPlan {
  id: string
  title?: string
  status?: string
  production_sha?: string | null
  recommendation?: string
  requires_approval: boolean
  customers?: unknown[]
  matrix?: Array<Record<string, unknown>>
}

export interface PaginatedList<T> {
  items: T[]
  total: number
}


// ── Repository discovery & import ────────────────────────────────────────────

/** A repository on the provider, offered for import into a project. */
export interface AvailableRepository {
  name: string
  namespace: string
  full_name: string
  clone_url: string
  default_branch: string
  web_url: string
  description: string
  size_bytes: number | null
  is_disabled: boolean
  /** Server-derived, already unique within the project. */
  suggested_slug: string
  already_imported: boolean
  imported_repository_id: string | null
}

export interface AvailableRepositoryListResponse {
  items: AvailableRepository[]
  total: number
  provider: string
  connection_label: string
}

export interface ImportedRepository {
  repo_url: string
  status: 'imported' | 'already_present' | 'not_accessible' | string
  repository_id: string | null
  slug: string | null
  detail: string | null
}

export interface RepositoryImportResponse {
  results: ImportedRepository[]
  imported_count: number
  skipped_count: number
}


// ── System graph ─────────────────────────────────────────────────────────────

export interface GraphNode {
  id: string
  stable_key: string
  kind: string
  name: string
  qualified_name: string | null
  path: string | null
  repository_id: string | null
  version: string | null
  /** Lives outside this system — referenced, never scanned. */
  external: boolean
  origin: string
  confidence: number
  /** Hops from the seed; 0 for a seed or for a full-graph fetch. */
  depth: number
  class: EvidenceClass | string
  evidence?: Array<{
    class: string
    path: string | null
    citation: string | null
    excerpt: string | null
    commit_sha?: string | null
  }>
}

export interface GraphEdge {
  id: string
  kind: string
  source: string
  target: string
  version: string | null
  /** declared | managed | resolved | unresolved */
  version_state: string | null
  managed_from: string | null
  scope: string | null
  declaration_count: number
  attributes: Record<string, unknown>
  class: EvidenceClass | string
}

export interface SystemGraph {
  class: string
  snapshot_id: string
  seeds: string[]
  truncated: boolean
  node_count: number
  edge_count: number
  nodes: GraphNode[]
  edges: GraphEdge[]
  markdown?: string
}

export interface SystemGraphStats {
  class: string
  snapshot_id: string
  entities_by_kind: Record<string, number>
  edges_by_kind: Record<string, number>
  /** declared | managed | resolved | unresolved — how each dependency version was determined. */
  version_states: Record<string, number>
  external_entities: number
}

export interface GraphPathResult {
  class: string
  found: boolean
  from: string
  to: string
  hops: number
  nodes: GraphNode[]
  edges: GraphEdge[]
  detail?: string
}

/** One deployable process in the service catalogue. */
export interface CatalogueEntry {
  id: string
  stable_key: string
  name: string
  application_name: string | null
  port: string | null
  context_path: string | null
  main_class: string | null
  module_path: string | null
  profiles: string[]
  endpoint_count: number
  /** Feign client names this service is configured to call. */
  calls: string[]
  feign_bindings: Record<string, Record<string, string>>
  helm_chart: string | null
  /** What is running, keyed by release name (environment, or environment · tenant). */
  deployed: Record<string, DeployedVersion>
  warnings: string[]
  repository_id: string | null
  repository_slug: string | null
  evidence: { path: string; line: number | null; commit_sha: string | null; class: string } | null
  conflicts: { name: boolean; port: boolean }
  class: string
}

/**
 * How a deployed commit stands to the published snapshot.
 *
 * `other_branch` is not drift: the environment is built from a line the scan
 * does not read, so nothing is known about that code either way. Showing it as
 * divergence invents a problem and hides a real gap in coverage.
 */
export type SnapshotRelation =
  | 'scanned'
  | 'other_commit'
  | 'other_branch'
  | 'repository_not_scanned'
  | 'unknown'

export interface DeployedVersion {
  environment: string | null
  image: string | null
  commit_sha: string | null
  short_sha: string | null
  build_id: number | null
  deployed_at: string | null
  /** Whether the deployed commit is one the current snapshot scanned. */
  in_current_snapshot: boolean | null
  source_branch: string | null
  snapshot_relation: SnapshotRelation | null
  commit_url?: string | null
  build_url?: string | null
  notes: string[]
  class: string
}

export interface ServiceCatalogue {
  class: string
  snapshot_id: string
  scanned_at: string | null
  total: number
  items: CatalogueEntry[]
  conflicts: {
    duplicate_names?: { application_name: string; repositories: string[] }[]
    duplicate_ports?: { port: string; repositories: string[] }[]
  }
  repositories_scanned: number | null
}

/** One module reached by a change, and how far from it. */
export interface ImpactModule {
  id: string
  stable_key: string
  kind: string
  name: string
  qualified_name: string | null
  path: string | null
  repository_id: string | null
  depth: number
  is_seed: boolean
  attributes?: Record<string, unknown>
}

export interface ImpactRepository {
  repository_id: string
  slug?: string
  name?: string
  repo_url?: string
  default_branch?: string
  depth: number
  modules: string[]
  /** Present when the repository is included for a reason other than owning a module. */
  why?: string
}

export interface ImpactApplication {
  id: string
  stable_key: string
  name: string
  application_name: string | null
  repository_id: string | null
  port: string | null
  endpoint_count: number
  class: string
  why: string
}

export interface ImpactEnvironment {
  release: string
  environment: string | null
  service_key: string
  image: string | null
  commit_sha: string | null
  short_sha: string | null
  in_current_snapshot: boolean | null
  class: string
}

export interface ImpactReport {
  class: string
  snapshot_id: string
  seeds: string[]
  resolved_seeds: string[]
  truncated?: boolean
  error?: string
  modules: ImpactModule[]
  module_count: number
  applications: ImpactApplication[]
  environments: ImpactEnvironment[]
  checkout: ImpactRepository[]
  coverage_note: string
}

/** An open pull request, as it stands on the provider right now. */
export interface LivePullRequest {
  number: number
  title: string
  repository_name: string
  repository_id: string | null
  repository_slug: string | null
  source_branch: string
  target_branch: string
  author: string
  created_at: string
  is_draft: boolean
  merge_status: string
  head_sha: string
  web_url: string
  reviewers: Array<{ name: string; vote: number }>
  class: string
}

/** Pull requests collapsed into the change they belong to. */
export interface PullRequestGroup {
  work_item: string | null
  pull_requests: LivePullRequest[]
  repositories: string[]
  target_branches: string[]
  authors: string[]
  class: string
  why: string
}

export interface LivePullRequests {
  class: string
  total: number
  untracked_repositories: string[]
  groups: PullRequestGroup[]
  pull_requests: LivePullRequest[]
}

/** How far a scan that is still running has got. */
export interface ScanProgress {
  phase?: string
  at?: string
  repositories_total?: number
  repositories_done?: number
  repositories_failed?: number
  current_repository?: string | null
  modules_found?: number
  applications_found?: number
  entities_written?: number
  relationships_written?: number
}

export interface ActiveScan {
  id: string
  status: string
  trigger: string | null
  created_at: string
  started_at: string | null
  progress: ScanProgress
  class: string
}

/** One thing the scan found wrong with the system. */
export interface SystemFinding {
  kind: string
  severity: 'high' | 'medium' | 'low'
  title: string
  detail: string
  items: Array<Record<string, unknown>>
  why_it_matters: string
  count: number
  class: string
}

export interface SystemFindings {
  class: string
  snapshot_id: string
  scanned_at: string | null
  findings: SystemFinding[]
  total: number
  repositories_failed: Array<{ slug?: string; repo_url?: string; error?: string }>
}

/** Whether a pull request's own build passed. CI, honestly named — it says
 * nothing about DEV; that is what VerificationRecord is for. */
export interface CiBuild {
  status: string
  verified: boolean
  build_id?: number
  definition?: string
  finished_at?: string | null
  url?: string
  detail?: string
  class: string
}

/** A claim that one exact commit was seen working (or not) on an environment.
 * `stale` is computed against the pull request's current head, never stored. */
export interface VerificationRecord {
  id: string
  environment: string
  sha: string
  status: string
  effective_status: string
  stale: boolean | null
  verified_by: string | null
  note: string | null
  updated_at: string | null
  class: string
}

/** §22 as an advisor: one POLICY verdict with its reasons. Blocks nothing. */
export interface MergeGate {
  class: string
  verdict: 'READY' | 'NOT_READY'
  items: Array<{
    key: string
    status: 'pass' | 'fail' | 'unknown'
    class: string
    detail: string
    required: boolean
  }>
  reasons: string[]
  note: string
}

export interface PullRequestDetail {
  class: string
  pull_request: LivePullRequest
  ci_build: CiBuild
  verifications: VerificationRecord[]
  merge_gate?: MergeGate
  changed_files: string[]
  impact: {
    primary?: Array<Record<string, unknown>>
    direct_consumers?: Array<Record<string, unknown>>
    transitive_consumers?: Array<Record<string, unknown>>
    applications?: Array<Record<string, unknown>>
    environments?: Array<Record<string, unknown>>
    coverage_note?: string | null
  } | null
  policy: {
    risk?: string
    ai_may_approve?: boolean
    blockers?: Array<{ code?: string; message?: string }>
    signals?: string[]
    tests?: Record<string, Array<Record<string, unknown>>>
  } | null
  change_set: { id: string; title: string; work_item_ref?: string | null; status: string } | null
  review_task: { id: string; status: string; title: string; result?: unknown } | null
  snapshot_id: string | null
}

/** One service running in one environment. */
export interface EnvironmentService {
  service_key: string
  image: string | null
  commit_sha: string | null
  short_sha: string | null
  bom_version: string | null
  build_id: number | null
  deployed_at: string | null
  in_current_snapshot: boolean | null
  source_branch: string | null
  snapshot_relation: SnapshotRelation | null
  /** Where this commit and this build can be opened on the provider. */
  commit_url?: string | null
  build_url?: string | null
  notes: string[]
}

/** The release's manifest edit: previewed as a change list, applied as a PR. */
export interface ManifestProposal {
  class: string
  release: string
  target_environment: string
  repository: string
  path: string
  base_branch: string
  base_commit: string | null
  changes: Array<{ service: string; from: string; to: string }>
  unchanged: number
  skipped: Array<{ service: string; why: string }>
  applied?: { branch: string; pull_request_url: string; number: number }
}

/** A release's scope: the changes it ships, each with its computed state. */
export interface ReleaseScope {
  class: string
  release: string
  changes: Array<{
    id: string
    title: string
    work_item_ref: string | null
    state: string
    ready: boolean
    added_at: string | null
  }>
  total: number
  ready: number
  verdict: 'READY' | 'NOT_READY'
  note: string
}

/** The manifest file an environment was read from — the file itself, live. */
export interface EnvironmentManifest {
  class: string
  environment: string
  repository: string
  path: string
  ref: string
  commit: string | null
  url: string
  content: string
  truncated: boolean
  synced_at: string | null
}

export interface EnvironmentState {
  id: string
  name: string
  tenant: string | null
  label: string
  source_repository: string | null
  source_path: string | null
  /** The manifest file itself, on the provider. */
  source_url?: string | null
  synced_at: string | null
  service_count: number
  /** Running a commit on the scanned line that is not the scanned commit. */
  drifted: number
  /** Running something the snapshot cannot speak for at all. */
  not_read: number
  not_in_snapshot: number
  /** The lines this environment is actually built from. */
  branches: string[]
  services: EnvironmentService[]
  class: string
}

export interface EnvironmentsResponse {
  class: string
  environments: EnvironmentState[]
  /** Which repository the manifests were read from, and whether anybody said so. */
  manifest_source?: {
    marked_repositories: string[]
    chosen_by: 'marked_repository' | 'name_pattern'
  }
}


export interface ReleaseDrift {
  class: string
  release: string
  environment?: string
  moved: Array<{
    service: string
    from: { image: string | null; commit_sha: string | null; bom_version: string | null }
    to: { image: string | null; commit_sha: string | null; bom_version: string | null }
  }>
  added: Array<{ service: string; image: string | null }>
  removed: Array<{ service: string; image: string | null }>
  unchanged: number
  as_of: string
}

/** What is happening in this system right now. */
export interface ProjectHome {
  class: string
  system: {
    repositories: number
    services: number
    entities: number
    relationships: number
    scanned_at: string | null
    status: string
    stale: boolean
  }
  changes: {
    active: number
    pipeline?: Record<string, number>
    linked_pull_requests: number
    recent: Array<{
      id: string
      title: string
      work_item_ref: string | null
      status: string
      repositories: number
      stale: boolean
    }>
  }
  delivery: {
    environments: Array<{
      label: string
      services: number
      drifted: number
      not_read: number
      branches: string[]
      bom_versions: string[]
    }>
    releases: Array<{
      id: string
      name: string
      candidate: string | null
      environment: string | null
      status: string
      risk: string
      reasons: string[]
    }>
  }
  automation: {
    total: number
    completed: number
    failed: number
    active: number
    avg_duration_seconds: number | null
    daily: Array<{ date: string; done: number; failed: number }>
    time_saved_hours: number | null
    cost_saved_usd: number | null
    /** What the saving rests on. `assumed` means nobody configured its inputs. */
    savings_basis: {
      class: string
      baseline_minutes_source: string
      hourly_rate_usd: number
      hourly_rate_source: string
      assumed: boolean
    } | null
  }
  attention: {
    findings: Array<{ kind: string; title: string; severity: string; count: number }>
    release_blockers: Array<{ release: string; status: string; risk: string }>
    running_tasks: number
  }
}
