import { Settings } from 'lucide-react'
import { cn } from '../../lib/utils'

const USER = {
  name: 'Can Cobanoglu',
  email: 'can@dynamate.ai',
  role: 'Admin',
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

interface ProfileCardProps {
  collapsed: boolean
  onOpenSettings: () => void
}

export function ProfileCard({ collapsed, onOpenSettings }: ProfileCardProps) {
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onOpenSettings}
        aria-label="Open settings"
        title={USER.name}
        className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-contrast shadow-sm transition-opacity hover:opacity-90"
      >
        {getInitials(USER.name)}
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2.5 rounded-[10px] bg-surface-muted px-3 py-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-contrast shadow-sm">
        {getInitials(USER.name)}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-bold leading-tight text-text-primary">
          {USER.name}
        </p>
        <p className="truncate text-xs text-text-muted">{USER.email}</p>
      </div>

      <button
        type="button"
        onClick={onOpenSettings}
        aria-label="Open settings"
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] text-text-muted',
          'transition-colors hover:bg-border hover:text-text-primary'
        )}
      >
        <Settings size={15} />
      </button>
    </div>
  )
}
