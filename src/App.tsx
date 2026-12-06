import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AppShell } from './components/layout/AppShell'
import { initTheme } from './lib/theme'

// Runs synchronously before React renders to prevent FOUC
initTheme()
import { Dashboard } from './pages/Dashboard'
import { TasksList } from './pages/tasks/TasksList'
import { TaskDetail } from './pages/tasks/TaskDetail'
import { AgentsPage } from './pages/agents/AgentsPage'
import { ProjectsPage } from './pages/projects/ProjectsPage'
import {
  ProjectWorkspace,
  ProjectOverviewSection,
  ProjectImpactSection,
  ProjectServicesSection,
  ProjectArchitectureSection,
  ProjectFindingsSection,
  ProjectRepositoriesSection,
  ProjectPullRequestsSection,
  ProjectChangeSetsSection,
  ProjectReleasesSection,
  ProjectReleasesListSection,
  ProjectAskRedirect,
  ProjectAgentsSection,
  ProjectTasksSection,
  ProjectSettingsSection,
} from './pages/projects/ProjectWorkspace'
import { RepositoryDetail } from './pages/repositories/RepositoryDetail'
import { PullRequestDetailPage } from './pages/pull-requests/PullRequestDetailPage'
import { ChangeSetDetail } from './pages/changesets/ChangeSetDetail'
import { ReleaseWorkspacePage } from './pages/releases/ReleaseWorkspacePage'
import { ConnectionsPage } from './pages/connections/ConnectionsPage'
import { ModelsPage } from './pages/models/ModelsPage'
import { SetupPage } from './pages/setup/SetupPage'
import { RulesPage } from './pages/rules/RulesPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchInterval: false,
      retry: 1,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/tasks" element={<TasksList />} />
            <Route path="/tasks/:id" element={<TaskDetail />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:projectId" element={<ProjectWorkspace />}>
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<ProjectOverviewSection />} />
              <Route path="architecture" element={<ProjectArchitectureSection />} />
              <Route path="findings" element={<ProjectFindingsSection />} />
              <Route path="services" element={<ProjectServicesSection />} />
              <Route path="impact" element={<ProjectImpactSection />} />
              <Route path="repositories" element={<ProjectRepositoriesSection />} />
              <Route path="repositories/:repositoryId" element={<RepositoryDetail />} />
              <Route path="pull-requests" element={<ProjectPullRequestsSection />} />
              <Route path="pull-requests/:number" element={<PullRequestDetailPage />} />
              <Route path="change-sets" element={<ProjectChangeSetsSection />} />
              <Route path="environments" element={<ProjectReleasesSection />} />
              <Route path="releases" element={<ProjectReleasesListSection />} />
              <Route path="ask" element={<ProjectAskRedirect />} />
              <Route path="agents" element={<ProjectAgentsSection />} />
              <Route path="tasks" element={<ProjectTasksSection />} />
              <Route path="settings" element={<ProjectSettingsSection />} />
              <Route path="*" element={<Navigate to="overview" replace />} />
            </Route>
            <Route path="/change-sets/:id" element={<ChangeSetDetail />} />
            <Route path="/releases/:id/workspace" element={<ReleaseWorkspacePage />} />
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="/rules" element={<RulesPage />} />
            <Route path="/setup" element={<SetupPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
            fontSize: '13px',
            color: 'var(--color-text-primary)',
          },
        }}
      />
    </QueryClientProvider>
  )
}
