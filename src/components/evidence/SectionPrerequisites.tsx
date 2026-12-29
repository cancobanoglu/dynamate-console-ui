import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { repositoriesApi, systemApi } from '../../lib/api'

/**
 * Delivery sections (PR impact, change sets, releases) only produce evidence
 * once repositories exist and a snapshot has been published. Rather than showing
 * an empty list that looks broken, state what is missing and link to the fix.
 */
export function SectionPrerequisites({ projectId }: { projectId: string }) {
  const { data: repos } = useQuery({
    queryKey: ['repositories', projectId],
    queryFn: () => repositoriesApi.listByProject(projectId),
  })

  const { data: system } = useQuery({
    queryKey: ['system', projectId, 'current'],
    queryFn: () => systemApi.current(projectId),
    retry: false,
  })

  const hasRepos = (repos?.items?.length ?? 0) > 0
  const status = system?.status ?? 'never_scanned'
  const hasSnapshot = status === 'fresh' || status === 'completed' || status === 'stale'

  if (hasRepos && hasSnapshot) return null

  return (
    <div className="note note-warning">
      <AlertTriangle size={15} className="mt-0.5 flex-shrink-0" />
      <div>
        <p className="font-bold">
          {!hasRepos ? 'No repositories attached yet' : 'No published system snapshot yet'}
        </p>
        <p className="mt-0.5">
          {!hasRepos
            ? 'Impact analysis is derived from repository contents, so this section stays empty until at least one repository is attached.'
            : 'Impact, ordering, and readiness are read from a published snapshot. Run a scan to populate them.'}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          {!hasRepos ? (
            <Link
              to={`/projects/${projectId}/repositories`}
              className="text-sm font-semibold underline"
            >
              Add a repository
            </Link>
          ) : (
            <Link to={`/projects/${projectId}/system`} className="text-sm font-semibold underline">
              Go to System Map and scan
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
