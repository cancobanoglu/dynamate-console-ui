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
    params?: { limit?: number; offset?: number }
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
    params?: { active_only?: boolean; limit?: number; offset?: number }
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

  delete: (id: string) =>
    api.delete<void>(`/v1/repositories/${id}`).then((r) => r.data),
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
