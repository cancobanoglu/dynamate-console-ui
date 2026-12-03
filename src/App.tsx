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
import { ProjectDetail } from './pages/projects/ProjectDetail'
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
            <Route path="/projects/:id" element={<ProjectDetail />} />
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
