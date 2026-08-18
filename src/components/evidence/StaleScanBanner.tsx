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
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
      <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
      <div>
        <p className="font-medium">
          {neverScanned ? 'This project has never been scanned.' : `System snapshot is ${status}.`}
        </p>
        {error && <p className="mt-0.5 text-[12px]">{error}</p>}
        {projectId && (
          <Link to={`/projects/${projectId}/system`} className="mt-1 inline-block text-[12px] font-medium underline">
            Open System tab
          </Link>
        )}
      </div>
    </div>
  )
}
