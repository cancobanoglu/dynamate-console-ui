import { AlertCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

export function StaleScanBanner({
  status,
  error,
  projectId,
}: {
  status?: string | null
  error?: string | null
  projectId?: string
}) {
  if (!status || status === 'fresh' || status === 'completed') return null
  const neverScanned = status === 'never_scanned'
  return (
    <div className="note note-warning mb-4">
      <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
      <div>
        <p className="font-bold">
          {neverScanned ? 'This project has never been scanned.' : `System snapshot is ${status}.`}
        </p>
        {error && <p className="mt-0.5 text-sm">{error}</p>}
        {projectId && (
          <Link to={`/projects/${projectId}/system`} className="mt-1 inline-block text-sm font-semibold underline">
            Open System tab
          </Link>
        )}
      </div>
    </div>
  )
}
