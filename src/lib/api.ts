import axios from 'axios'
import type {
  Task,
  TaskCreateRequest,
  Agent,
  AgentCreateRequest,
  AgentUpdateRequest,
  Project,
  ProjectCreateRequest,
  ProjectUpdateRequest,
  ProjectMetrics,
  Repository,
  RepositoryCreateRequest,
  RepositoryUpdateRequest,
  AvailableRepositoryListResponse,
  RepositoryImportResponse,
  Connection,
  ConnectionCreateRequest,
  ConnectionUpdateRequest,
  ConnectionTestResult,
  ModelEndpoint,
  ModelEndpointCreateRequest,
  ModelEndpointUpdateRequest,
  ModelEndpointTestResult,
  ProjectConnectionResponse,
  ProjectConnectionItem,
  AutomationRule,
  RuleCreateRequest,
  RuleUpdateRequest,
  Checkpoint,
  SetupStatus,
  PaginatedResponse,
  ProjectSlackChannel,
  ProjectSlackChannelCreateRequest,
  SlackChannelOption,
  CurrentSystem,
  SystemScan,
  EnvironmentsResponse,
  ReleaseDrift,
  ImpactReport,
  ProjectHome,
  LivePullRequest,
  LivePullRequests,
  PullRequestDetail,
  ServiceCatalogue,
  SystemFindings,
  SystemEntity,
  SystemGraph,
  SystemGraphStats,
  GraphPathResult,
  ChangeSet,
  ReleaseRecord,
  ReadinessResult,
  CopilotAnswer,
  CopilotStreamEvent,
  ChangeSetDetailPayload,
  WorkItemSummary,
  WorkspaceSettings,
  CopilotConversationSummary,
  CopilotThreadMessage,
  PullRequestSummary,
  HotfixPlan,
  PaginatedList,
} from '../types'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    return Promise.reject(err)
  }
)

export const SSE_BASE = API_BASE

// Tasks
export const tasksApi = {
  list: (params?: { status?: string; limit?: number; offset?: number }) =>
    api
      .get<PaginatedResponse<Task>>('/v1/tasks', { params })
      .then((r) => r.data),

  listByProject: (
    projectId: string,
    params?: { status?: string; limit?: number; offset?: number }
  ) =>
    api
      .get<PaginatedResponse<Task>>(`/v1/projects/${projectId}/tasks`, { params })
      .then((r) => r.data),

  get: (id: string) => api.get<Task>(`/v1/tasks/${id}`).then((r) => r.data),

  create: (data: TaskCreateRequest) =>
    api.post<Task>('/v1/tasks', data).then((r) => r.data),

  cancel: (id: string) =>
    api.delete<Task>(`/v1/tasks/${id}`).then((r) => r.data),

  rerun: (id: string) =>
    api.post<Task>(`/v1/tasks/${id}/rerun`).then((r) => r.data),
}

// Checkpoints
export const checkpointsApi = {
  list: (params?: { status?: string; limit?: number; offset?: number }) =>
    api
      .get<PaginatedResponse<Checkpoint>>('/v1/checkpoints', { params })
      .then((r) => r.data),

  listByTask: (
    taskId: string,
    params?: { newest_first?: boolean; limit?: number; offset?: number }
  ) =>
    api
      .get<PaginatedResponse<Checkpoint>>(
        `/v1/checkpoints/by-task/${taskId}`,
        { params }
      )
      .then((r) => r.data),

  answer: (checkpointId: string, answer: string) =>
    api
      .post<Checkpoint>(`/v1/checkpoints/${checkpointId}/answer`, { answer })
      .then((r) => r.data),
}

// Agents
export const agentsApi = {
  list: (params?: { active_only?: boolean }) =>
    api
      .get<PaginatedResponse<Agent>>('/v1/agents', { params })
      .then((r) => r.data),

  get: (id: string) => api.get<Agent>(`/v1/agents/${id}`).then((r) => r.data),

  create: (data: AgentCreateRequest) =>
    api.post<Agent>('/v1/agents', data).then((r) => r.data),

  update: (id: string, data: AgentUpdateRequest) =>
    api.put<Agent>(`/v1/agents/${id}`, data).then((r) => r.data),
}

// Projects
export const projectsApi = {
  list: (params?: {
    active_only?: boolean
    limit?: number
    offset?: number
  }) =>
    api
      .get<PaginatedResponse<Project>>('/v1/projects', { params })
      .then((r) => r.data),

  get: (id: string) =>
    api.get<Project>(`/v1/projects/${id}`).then((r) => r.data),

  create: (data: ProjectCreateRequest) =>
    api.post<Project>('/v1/projects', data).then((r) => r.data),

  update: (id: string, data: ProjectUpdateRequest) =>
    api.put<Project>(`/v1/projects/${id}`, data).then((r) => r.data),

  assignAgent: (projectId: string, agentId: string, role = 'developer') =>
    api
      .post<Project>(`/v1/projects/${projectId}/agents`, {
        agent_id: agentId,
        role,
      })
      .then((r) => r.data),

  removeAgent: (projectId: string, agentId: string) =>
    api
      .delete<Project>(`/v1/projects/${projectId}/agents/${agentId}`)
      .then((r) => r.data),

  getConnections: (projectId: string) =>
    api
      .get<ProjectConnectionResponse[]>(
        `/v1/projects/${projectId}/connections`
      )
      .then((r) => r.data),

  setConnections: (projectId: string, items: ProjectConnectionItem[]) =>
    api
      .put<ProjectConnectionResponse[]>(
        `/v1/projects/${projectId}/connections`,
        items
      )
      .then((r) => r.data),

  removeConnection: (
    projectId: string,
    purpose: 'git' | 'notification' | 'issue_tracker'
  ) =>
    api
      .delete(`/v1/projects/${projectId}/connections/${purpose}`)
      .then((r) => r.data),

  /**
   * GET /v1/projects/{id}/metrics
   * Rolling-window analytics for a project.
   * @param days - Window size in days (1–90, default 14).
   * All date bucketing is UTC. Response is cached for 60 s (Cache-Control: private, max-age=60).
   */
  getMetrics: (id: string, params?: { days?: number }) =>
    api
      .get<ProjectMetrics>(`/v1/projects/${id}/metrics`, { params })
      .then((r) => r.data),
}

// Repositories
export const repositoriesApi = {
  listByProject: (
    projectId: string,
    params?: { active_only?: boolean; q?: string; limit?: number; offset?: number }
  ) =>
    api
      .get<PaginatedResponse<Repository>>(
        `/v1/projects/${projectId}/repositories`,
        { params }
      )
      .then((r) => r.data),

  createInProject: (projectId: string, data: RepositoryCreateRequest) =>
    api
      .post<Repository>(`/v1/projects/${projectId}/repositories`, data)
      .then((r) => r.data),

  get: (id: string) =>
    api.get<Repository>(`/v1/repositories/${id}`).then((r) => r.data),

  update: (id: string, data: RepositoryUpdateRequest) =>
    api.put<Repository>(`/v1/repositories/${id}`, data).then((r) => r.data),

  /** Regenerate summary + embedding — the person's description included. */
  reindex: (id: string) =>
    api.post<Repository>(`/v1/repositories/${id}/reindex`).then((r) => r.data),

  delete: (id: string) =>
    api.delete<void>(`/v1/repositories/${id}`).then((r) => r.data),

  /** Repositories the project's git connection can reach, for the import picker. */
  listAvailable: (
    projectId: string,
    params?: { search?: string; include_imported?: boolean; limit?: number; offset?: number }
  ) =>
    api
      .get<AvailableRepositoryListResponse>(
        `/v1/projects/${projectId}/repositories/available`,
        { params }
      )
      .then((r) => r.data),

  /** Bulk import. Idempotent — re-importing an existing repo is a no-op. */
  import: (projectId: string, cloneUrls: string[]) =>
    api
      .post<RepositoryImportResponse>(`/v1/projects/${projectId}/repositories/import`, {
        clone_urls: cloneUrls,
      })
      .then((r) => r.data),
}

// Connections
export const connectionsApi = {
  list: (params?: { category?: string; provider?: string }) =>
    api
      .get<PaginatedResponse<Connection>>('/v1/connections', { params })
      .then((r) => r.data),

  get: (id: string) =>
    api.get<Connection>(`/v1/connections/${id}`).then((r) => r.data),

  create: (data: ConnectionCreateRequest) =>
    api.post<Connection>('/v1/connections', data).then((r) => r.data),

  update: (id: string, data: ConnectionUpdateRequest) =>
    api.put<Connection>(`/v1/connections/${id}`, data).then((r) => r.data),

  delete: (id: string) =>
    api.delete<void>(`/v1/connections/${id}`).then((r) => r.data),

  test: (id: string) =>
    api
      .post<ConnectionTestResult>(`/v1/connections/${id}/test`)
      .then((r) => r.data),

  setDefault: (id: string) =>
    api
      .post<Connection>(`/v1/connections/${id}/set-default`)
      .then((r) => r.data),

  listSlackChannels: (connectionId: string) =>
    api
      .post<{ channels: SlackChannelOption[] }>(
        `/v1/connections/${connectionId}/slack/list-channels`
      )
      .then((r) => r.data),
}

// Model endpoints
export const modelEndpointsApi = {
  list: () =>
    api
      .get<PaginatedResponse<ModelEndpoint>>('/v1/model-endpoints')
      .then((r) => r.data),

  create: (data: ModelEndpointCreateRequest) =>
    api.post<ModelEndpoint>('/v1/model-endpoints', data).then((r) => r.data),

  update: (id: string, data: ModelEndpointUpdateRequest) =>
    api.put<ModelEndpoint>(`/v1/model-endpoints/${id}`, data).then((r) => r.data),

  delete: (id: string) =>
    api.delete<void>(`/v1/model-endpoints/${id}`).then((r) => r.data),

  test: (id: string) =>
    api
      .post<ModelEndpointTestResult>(`/v1/model-endpoints/${id}/test`)
      .then((r) => r.data),
}

// Automation Rules
export const rulesApi = {
  list: (params?: {
    active_only?: boolean
    limit?: number
    offset?: number
  }) =>
    api
      .get<PaginatedResponse<AutomationRule>>('/v1/rules', { params })
      .then((r) => r.data),

  get: (id: string) =>
    api.get<AutomationRule>(`/v1/rules/${id}`).then((r) => r.data),

  create: (data: RuleCreateRequest) =>
    api.post<AutomationRule>('/v1/rules', data).then((r) => r.data),

  update: (id: string, data: RuleUpdateRequest) =>
    api.put<AutomationRule>(`/v1/rules/${id}`, data).then((r) => r.data),

  delete: (id: string) =>
    api.delete<void>(`/v1/rules/${id}`).then((r) => r.data),
}

// Setup
export const setupApi = {
  getStatus: () =>
    api.get<SetupStatus>('/v1/setup/status').then((r) => r.data),

  testSlack: () =>
    api
      .post<{ ok: boolean; channel?: string; error?: string }>(
        '/v1/setup/slack/test'
      )
      .then((r) => r.data),

  testGitlab: () =>
    api
      .post<{ ok: boolean; user?: string; error?: string }>(
        '/v1/setup/gitlab/test'
      )
      .then((r) => r.data),
}

// Project Slack Channels
export const slackChannelsApi = {
  listByProject: (projectId: string) =>
    api
      .get<ProjectSlackChannel[]>(`/v1/projects/${projectId}/slack-channels`)
      .then((r) => r.data),

  create: (projectId: string, data: ProjectSlackChannelCreateRequest) =>
    api
      .post<ProjectSlackChannel>(
        `/v1/projects/${projectId}/slack-channels`,
        data
      )
      .then((r) => r.data),

  delete: (projectId: string, channelDbId: string) =>
    api
      .delete<void>(
        `/v1/projects/${projectId}/slack-channels/${channelDbId}`
      )
      .then((r) => r.data),
}

export const livePullRequestsApi = {
  /** Read straight from the provider — open pull requests change under you. */
  list: (projectId: string) =>
    api
      .get<LivePullRequests>(`/v1/projects/${projectId}/pull-requests/live`)
      .then((r) => r.data),
  /** Everything a reviewer would otherwise assemble from five screens. */
  detail: (projectId: string, number: number) =>
    api
      .get<PullRequestDetail>(`/v1/projects/${projectId}/pull-requests/${number}/detail`)
      .then((r) => r.data),
  /** Record that this pull request's current commit was seen working on DEV. */
  recordVerification: (
    projectId: string,
    number: number,
    body: { status: string; note?: string; sha?: string }
  ) =>
    api
      .post<import('../types').VerificationRecord>(
        `/v1/projects/${projectId}/pull-requests/${number}/verifications`,
        body
      )
      .then((r) => r.data),
  /** Hand a pull request to a review agent, with the graph evidence attached. */
  review: (projectId: string, pr: LivePullRequest & { agent_slug?: string }) =>
    api
      .post<{ task_id: string; title: string; changed_files: number }>(
        `/v1/projects/${projectId}/pull-requests/review`,
        pr
      )
      .then((r) => r.data),
}

export const workspaceApi = {
  /** The inputs behind every "saved" figure — a workspace decision, not a project one. */
  getSettings: () => api.get<WorkspaceSettings>('/v1/workspace/settings').then((r) => r.data),

  updateSettings: (
    data: Partial<
      Pick<WorkspaceSettings, 'default_manual_baseline_minutes' | 'developer_hourly_rate_usd'>
    >
  ) => api.put<WorkspaceSettings>('/v1/workspace/settings', data).then((r) => r.data),
}

export const homeApi = {
  /** One call: what is happening in this system right now. */
  get: (projectId: string) =>
    api.get<ProjectHome>(`/v1/projects/${projectId}/home`).then((r) => r.data),
}

export const systemApi = {
  current: (projectId: string) =>
    api.get<CurrentSystem>(`/v1/projects/${projectId}/system/current`).then((r) => r.data),
  listScans: (projectId: string) =>
    api.get<PaginatedList<SystemScan>>(`/v1/projects/${projectId}/system/scans`).then((r) => r.data),
  getScan: (projectId: string, scanId: string) =>
    api.get<SystemScan>(`/v1/projects/${projectId}/system/scans/${scanId}`).then((r) => r.data),
  createScan: (projectId: string, data?: { trigger?: string; repository_ids?: string[] }) =>
    api.post<SystemScan>(`/v1/projects/${projectId}/system/scans`, data ?? { trigger: 'manual' }).then((r) => r.data),
  query: (projectId: string, data: { seeds?: string[]; query?: string; max_depth?: number }) =>
    api.post(`/v1/projects/${projectId}/system/query`, data).then((r) => r.data),
  getEntity: (projectId: string, entityId: string) =>
    api.get<SystemEntity>(`/v1/projects/${projectId}/system/entities/${entityId}`).then((r) => r.data),
  /** Deployable processes, read from the code that declares them. */
  catalogue: (projectId: string) =>
    api.get<ServiceCatalogue>(`/v1/projects/${projectId}/system/catalogue`).then((r) => r.data),
  /** What the scan found wrong — derived from the snapshot, not from its stats. */
  findings: (projectId: string) =>
    api.get<SystemFindings>(`/v1/projects/${projectId}/system/findings`).then((r) => r.data),
  /** What each environment is running, from the deployment manifests. */
  environments: (projectId: string) =>
    api
      .get<EnvironmentsResponse>(`/v1/projects/${projectId}/system/deployments`)
      .then((r) => r.data),
  /** The manifest file an environment was read from — read live, read-only. */
  environmentManifest: (projectId: string, environmentId: string) =>
    api
      .get<import('../types').EnvironmentManifest>(
        `/v1/projects/${projectId}/system/environments/${environmentId}/manifest`
      )
      .then((r) => r.data),
  /** Re-read deployment history from the git provider's pipelines. */
  syncDeployments: (projectId: string) =>
    api.post(`/v1/projects/${projectId}/system/deployments/sync`).then((r) => r.data),
  /** What a change to these entities reaches, out to the environments running it. */
  impact: (projectId: string, data: { seeds: string[]; depth?: number }) =>
    api.post<ImpactReport>(`/v1/projects/${projectId}/system/impact`, data).then((r) => r.data),
}

/** The system graph — nodes *and* edges, straight from SQL traversal. */
export const graphApi = {
  get: (
    projectId: string,
    params?: {
      entity_kinds?: string
      edge_kinds?: string
      repository_id?: string
      include_external?: boolean
      limit?: number
      snapshot_id?: string
    }
  ) =>
    api
      .get<SystemGraph>(`/v1/projects/${projectId}/system/graph`, { params })
      .then((r) => r.data),

  stats: (projectId: string, params?: { snapshot_id?: string }) =>
    api
      .get<SystemGraphStats>(`/v1/projects/${projectId}/system/graph/stats`, { params })
      .then((r) => r.data),

  /** Expand around a node. direction=in answers "who uses this". */
  neighbors: (
    projectId: string,
    params: {
      seeds: string
      depth?: number
      direction?: 'in' | 'out' | 'both'
      edge_kinds?: string
      limit?: number
    }
  ) =>
    api
      .get<SystemGraph>(`/v1/projects/${projectId}/system/graph/neighbors`, { params })
      .then((r) => r.data),

  path: (projectId: string, params: { from: string; to: string; max_hops?: number }) =>
    api
      .get<GraphPathResult>(`/v1/projects/${projectId}/system/graph/path`, { params })
      .then((r) => r.data),
}

export const dependenciesApi = {
  repository: (repositoryId: string) =>
    api.get(`/v1/repositories/${repositoryId}/dependencies`).then((r) => r.data),
  graph: (repositoryId: string) =>
    api.get(`/v1/repositories/${repositoryId}/dependency-graph`).then((r) => r.data),
  consumers: (projectId: string, params: { group: string; artifact: string; transitive?: boolean }) =>
    api.get(`/v1/projects/${projectId}/dependencies/consumers`, { params }).then((r) => r.data),
  path: (projectId: string, params: { from: string; to: string }) =>
    api.get(`/v1/projects/${projectId}/dependencies/path`, { params }).then((r) => r.data),
  impact: (projectId: string, params: { entity_id: string; depth?: number }) =>
    api.get(`/v1/projects/${projectId}/dependencies/impact`, { params }).then((r) => r.data),
  bomDiff: (projectId: string, bomId: string, params: { from: string; to: string }) =>
    api.get(`/v1/projects/${projectId}/boms/${bomId}/diff`, { params }).then((r) => r.data),
}

export const pullRequestsApi = {
  list: (projectId: string) =>
    api.get<PaginatedList<PullRequestSummary>>(`/v1/projects/${projectId}/pull-requests`).then((r) => r.data),
  analyze: (projectId: string, data: { number: string; repository_id: string }) =>
    api.post(`/v1/projects/${projectId}/pull-requests/analyze`, data).then((r) => r.data),
  get: (id: string) => api.get(`/v1/pull-requests/${id}`).then((r) => r.data),
}

export const workItemsApi = {
  list: (projectId: string) =>
    api
      .get<{ items: WorkItemSummary[]; total: number }>(`/v1/projects/${projectId}/work-items`)
      .then((r) => r.data),

  /** Fetch one key from the configured issue tracker (JIRA first). */
  importFromTracker: (projectId: string, key: string) =>
    api
      .post<WorkItemSummary>(`/v1/projects/${projectId}/work-items/import`, { key })
      .then((r) => r.data),

  createManual: (projectId: string, data: { external_id: string; title: string; description?: string }) =>
    api.post<WorkItemSummary>(`/v1/projects/${projectId}/work-items`, data).then((r) => r.data),

  /** Poll the tracker for recent movement; JQL comes from config or is derived. */
  sync: (projectId: string) =>
    api
      .post<{
        jql: string
        jql_source: string
        fetched: number
        created: number
        updated: number
        status_changes: Array<{ key: string; from: string | null; to: string | null }>
      }>(`/v1/projects/${projectId}/work-items/sync`)
      .then((r) => r.data),

  /** Which repositories this work item probably touches — proposed, not decided. */
  suggestChange: (projectId: string, workItemId: string) =>
    api
      .post<import('../types').SuggestChangeReport>(
        `/v1/projects/${projectId}/work-items/${workItemId}/suggest-change`
      )
      .then((r) => r.data),
}

export const changeSetsApi = {
  /** Hand the whole change to the agent — repositories in dependency order. */
  startOrchestration: (id: string, body?: { agent_slug?: string }) =>
    api
      .post<{ task_id: string; agent: string; order: string[]; pending: number }>(
        `/v1/change-sets/${id}/start-development`,
        body ?? {}
      )
      .then((r) => r.data),
  /** Hand one repository of this change to a coding agent. */
  startDevelopment: (id: string, itemId: string, body?: { agent_slug?: string }) =>
    api
      .post<{ task_id: string; agent: string }>(
        `/v1/change-sets/${id}/items/${itemId}/start-development`,
        body ?? {}
      )
      .then((r) => r.data),
  /** Stage this change's DEV deployment behind a human checkpoint. */
  readyForDev: (id: string) =>
    api.post(`/v1/change-sets/${id}/ready-for-dev`).then((r) => r.data),
  /** Observe what of this change is actually running in an environment. */
  observe: (id: string, environment: string) =>
    api
      .post<import('../types').DevObservationReport>(`/v1/change-sets/${id}/observe`, {
        environment,
      })
      .then((r) => r.data),
  /** A person's word about the whole change on an environment — bound per
   * primary pull request at its current commit. */
  verify: (id: string, body: { environment: string; status: string; note?: string }) =>
    api
      .post<{ recorded: number }>(`/v1/change-sets/${id}/verify`, body)
      .then((r) => r.data),
  list: (projectId: string) =>
    api.get<PaginatedList<ChangeSet>>(`/v1/projects/${projectId}/change-sets`).then((r) => r.data),
  create: (
    projectId: string,
    data: {
      title: string
      objective?: string
      work_item_ref?: string
      repository_ids?: string[]
      entity_keys?: string[]
    }
  ) => api.post<ChangeSet>(`/v1/projects/${projectId}/change-sets`, data).then((r) => r.data),
  /** Attach the open pull requests carrying this change set's work item. */
  linkPullRequests: (id: string) =>
    api
      .post<{ linked: number; matched: number; additional: unknown[]; skipped: unknown[] }>(
        `/v1/change-sets/${id}/link-pull-requests`
      )
      .then((r) => r.data),
  get: (id: string) => api.get<ChangeSetDetailPayload>(`/v1/change-sets/${id}`).then((r) => r.data),
  approve: (id: string) => api.post<ChangeSet>(`/v1/change-sets/${id}/approve`).then((r) => r.data),
}

export const releasesApi = {
  list: (projectId: string) =>
    api.get<PaginatedList<ReleaseRecord>>(`/v1/projects/${projectId}/releases`).then((r) => r.data),
  create: (projectId: string, data: { name: string; candidate?: string; environment?: string; manifest?: unknown; path?: string }) =>
    api.post<ReleaseRecord>(`/v1/projects/${projectId}/releases`, data).then((r) => r.data),
  get: (id: string) => api.get<ReleaseRecord>(`/v1/releases/${id}`).then((r) => r.data),
  /** Freeze what an environment is running into a named release. */
  cut: (projectId: string, data: { environment_id: string; name: string; candidate?: string }) =>
    api.post<ReleaseRecord>(`/v1/projects/${projectId}/releases/cut`, data).then((r) => r.data),
  /** What the environment has moved on to since this release was cut. */
  drift: (id: string) => api.get<ReleaseDrift>(`/v1/releases/${id}/drift`).then((r) => r.data),
  readiness: (id: string) => api.get<ReadinessResult>(`/v1/releases/${id}/readiness`).then((r) => r.data),
  /** Which changes this release ships, each with its computed state. */
  scope: (id: string) =>
    api.get<import('../types').ReleaseScope>(`/v1/releases/${id}/scope`).then((r) => r.data),
  /** Preview (apply=false) or open as a PR (apply=true) the manifest edit. */
  manifestProposal: (id: string, body: { target_environment: string; apply: boolean }) =>
    api
      .post<import('../types').ManifestProposal>(`/v1/releases/${id}/manifest-proposal`, body)
      .then((r) => r.data),
  updateScope: (id: string, body: { add?: string[]; remove?: string[] }) =>
    api
      .post<import('../types').ReleaseScope>(`/v1/releases/${id}/scope`, body)
      .then((r) => r.data),
  diff: (leftId: string, rightId: string) => api.get(`/v1/releases/${leftId}/diff/${rightId}`).then((r) => r.data),
  workspace: (id: string) =>
    api.get<{ release: ReleaseRecord; readiness: ReadinessResult; can_mutate: boolean }>(`/v1/releases/${id}/workspace`).then((r) => r.data),
}

export const copilotApi = {
  ask: (projectId: string, data: { question: string; conversation_id?: string; scope_type?: string; scope_id?: string }) =>
    api.post<CopilotAnswer>(`/v1/projects/${projectId}/copilot/ask`, data).then((r) => r.data),

  /**
   * The same answer, delivered while it is being worked out.
   *
   * fetch rather than EventSource: EventSource can only issue GET, and the
   * question, the thread and the anchor belong in a body. `onEvent` sees every
   * event in order and the promise resolves once the stream closes.
   */
  askStream: async (
    projectId: string,
    data: { question: string; conversation_id?: string; scope_type?: string; scope_id?: string },
    onEvent: (event: CopilotStreamEvent) => void,
    signal?: AbortSignal
  ): Promise<void> => {
    const response = await fetch(`${API_BASE}/v1/projects/${projectId}/copilot/ask/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal,
    })
    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '')
      throw new Error(detail || `Copilot stream failed (${response.status})`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      // Events are separated by a blank line and can arrive split across
      // chunks, so only whole ones are taken and the remainder is kept.
      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        const payload = frame.replace(/^data: ?/, '')
        if (payload) {
          try {
            onEvent(JSON.parse(payload) as CopilotStreamEvent)
          } catch {
            // A frame we cannot read is not a reason to drop the rest.
          }
        }
        boundary = buffer.indexOf('\n\n')
      }
    }
  },

  listConversations: (projectId: string, params?: { limit?: number; offset?: number }) =>
    api
      .get<PaginatedList<CopilotConversationSummary>>(
        `/v1/projects/${projectId}/copilot/conversations`,
        { params }
      )
      .then((r) => r.data),

  getConversation: (conversationId: string) =>
    api
      .get<{
        id: string
        project_id: string
        scope_type: string
        scope_id?: string | null
        snapshot_id?: string | null
        can_mutate: boolean
        messages: CopilotThreadMessage[]
      }>(`/v1/copilot/conversations/${conversationId}`)
      .then((r) => r.data),
}

export const hotfixesApi = {
  analyze: (projectId: string, data: { release_id: string; service_key: string; main_sha?: string; title?: string }) =>
    api.post<HotfixPlan>(`/v1/projects/${projectId}/hotfixes/analyze`, data).then((r) => r.data),
  get: (id: string) => api.get<HotfixPlan>(`/v1/hotfixes/${id}`).then((r) => r.data),
}
