import { useOutletContext } from 'react-router-dom'
import type { Project } from '../../types'

export interface ProjectWorkspaceContext {
  project: Project
  openNewTask: () => void
}

/** Every project section reads the already-fetched project from the layout. */
export function useProjectWorkspace() {
  return useOutletContext<ProjectWorkspaceContext>()
}
