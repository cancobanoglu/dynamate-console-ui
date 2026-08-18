import { LogOut, User } from 'lucide-react'

const USER = {
  name: 'Can Cobanoglu',
  email: 'can@dynamate.ai',
  role: 'Admin',
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function ProfileTab() {
  return (
    <div className="space-y-6">
      {/* Avatar + identity */}
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent text-[20px] font-bold text-white shadow">
          {getInitials(USER.name)}
        </div>
        <div>
          <p className="text-[16px] font-semibold text-text-primary">{USER.name}</p>
          <p className="text-[13px] text-text-secondary">{USER.email}</p>
          <span className="mt-1 inline-flex items-center rounded-full bg-accent-light px-2 py-0.5 text-[11px] font-semibold text-accent">
            {USER.role}
          </span>
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* Fields (read-only for now) */}
      <div className="space-y-4">
        <div className="form-group">
          <label className="form-label">Full name</label>
          <div className="input flex items-center gap-2 text-text-secondary">
            <User size={14} className="shrink-0 text-text-muted" />
            {USER.name}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Email</label>
          <div className="input flex items-center text-text-secondary">{USER.email}</div>
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* Sign out */}
      <button type="button" className="btn btn-danger btn-sm flex items-center gap-1.5">
        <LogOut size={14} />
        Sign out
      </button>

      <p className="text-[11px] text-text-muted">
        Account management and team settings will be available in a future release.
      </p>
    </div>
  )
}
