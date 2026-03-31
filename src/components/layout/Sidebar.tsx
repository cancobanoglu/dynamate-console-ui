import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  ListTodo,
  Bot,
  FolderGit2,
  Key,
  Zap,
  Activity,
  ChevronLeft,
  ChevronsRight,
  X,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useQuery } from '@tanstack/react-query'
import { projectsApi, tasksApi } from '../../lib/api'

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { to: '/tasks', icon: ListTodo, label: 'Tasks' },
  { to: '/agents', icon: Bot, label: 'Agents' },
  { to: '/projects', icon: FolderGit2, label: 'Projects' },
  { to: '/connections', icon: Key, label: 'Connections' },
]

const SECONDARY_ITEMS = [
  { to: '/rules', icon: Zap, label: 'Automation Rules', phase2: true },
  { to: '/setup', icon: Activity, label: 'Setup & Diagnostics' },
]

interface SidebarProps {
  collapsed: boolean
  isDesktop: boolean
  open: boolean
  onClose: () => void
  onToggleCollapse: () => void
}

interface SidebarNavItemProps {
  to: string
  icon: typeof LayoutDashboard
  label: string
  collapsed: boolean
  exact?: boolean
  badge?: number
  phase2?: boolean
  isActivePath: (to: string, exact?: boolean) => boolean
}

function SidebarNavItem({
  to,
  icon: Icon,
  label,
  collapsed,
  exact,
  badge,
  phase2,
  isActivePath,
}: SidebarNavItemProps) {
  return (
    <NavLink
      to={to}
      end={exact}
      title={collapsed ? label : undefined}
      className={({ isActive: active }) =>
        cn(
          'group relative flex items-center text-[13px] transition-all duration-200',
          collapsed
            ? 'justify-center rounded-[10px] px-0 py-2'
            : 'gap-2.5 rounded-[8px] px-3 py-2',
          active || isActivePath(to, exact)
            ? 'bg-[#111111] text-white shadow-sm'
            : 'text-text-secondary hover:bg-[#F4F1EA] hover:text-text-primary'
        )
      }
    >
      {({ isActive: active }) => {
        const current = active || isActivePath(to, exact)
        return (
          <>
            <div
              className={cn(
                'relative flex items-center justify-center transition-colors',
                collapsed ? 'h-8 w-8' : 'h-7 w-7 rounded-[6px]',
                current
                  ? 'text-white'
                  : 'text-text-primary'
              )}
            >
              <Icon size={collapsed ? 17 : 16} strokeWidth={current ? 2.2 : 2} />
              {collapsed && badge != null && badge > 0 && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-amber-500" />
              )}
            </div>

            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
                {badge != null && badge > 0 && (
                  <span
                    className={cn(
                      'min-w-[20px] rounded-full px-1.5 py-px text-center text-[10px] font-semibold leading-[16px]',
                      current ? 'bg-amber-400 text-amber-950' : 'bg-amber-100 text-amber-700'
                    )}
                  >
                    {badge}
                  </span>
                )}
                {phase2 && (
                  <span
                    className={cn(
                      'rounded-full border px-1.5 py-px text-[9px] font-medium leading-[14px]',
                      current
                        ? 'border-white/15 bg-white/10 text-white/80'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                    )}
                  >
                    Soon
                  </span>
                )}
              </>
            )}
          </>
        )
      }}
    </NavLink>
  )
}

export function Sidebar({
  collapsed,
  isDesktop,
  open,
  onClose,
  onToggleCollapse,
}: SidebarProps) {
  const location = useLocation()
  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
    staleTime: 60_000,
  })
  const projects = projectsData?.items ?? []

  const { data: waitingData } = useQuery({
    queryKey: ['tasks', { status: 'waiting_human' }],
    queryFn: () => tasksApi.list({ status: 'waiting_human' }),
    refetchInterval: 30_000,
    staleTime: 10_000,
  })
  const waitingCount = waitingData?.items?.length ?? 0

  const isActive = (to: string, exact = false) => {
    if (exact) return location.pathname === to
    return location.pathname.startsWith(to)
  }

  const isCollapsed = collapsed && isDesktop

  return (
    <>
      {!isDesktop && open && (
        <button
          type="button"
          aria-label="Close sidebar overlay"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-[#0F0F0E]/45 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        className={cn(
          'fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-[#E8E6E0] bg-white transition-all duration-300',
          isDesktop ? 'translate-x-0' : open ? 'translate-x-0' : '-translate-x-full',
          isDesktop
            ? isCollapsed ? 'w-[68px]' : 'w-[260px]'
            : 'w-[280px]'
        )}
      >
        {/* Header */}
        <div className={cn('border-b border-[#E8E6E0]', isCollapsed ? 'px-0 py-3' : 'px-4 py-3')}>
          {isCollapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="group mx-auto flex flex-col items-center gap-1.5"
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#111111] shadow-sm transition-transform group-hover:scale-105">
                <Bot size={16} className="text-white" />
                <div className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-[1.5px] border-white bg-emerald-400" />
              </div>
              <ChevronsRight size={12} className="text-text-muted transition-colors group-hover:text-text-primary" />
            </button>
          ) : (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#111111] shadow-sm">
                  <Bot size={16} className="text-white" />
                  <div className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-[1.5px] border-white bg-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold tracking-[-0.01em] text-text-primary leading-tight">
                    Dynamate
                  </p>
                  <p className="text-[11px] text-text-muted leading-tight">Console</p>
                </div>
              </div>

              {isDesktop ? (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Collapse sidebar"
                  className="flex h-7 w-7 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-[#F4F1EA] hover:text-text-primary"
                >
                  <ChevronLeft size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sidebar"
                  className="flex h-7 w-7 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-[#F4F1EA] hover:text-text-primary lg:hidden"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav
          className={cn(
            'flex-1 overflow-y-auto py-3',
            isCollapsed ? 'px-2' : 'px-3'
          )}
        >
          {!isCollapsed && (
            <div className="mb-1 px-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                Menu
              </p>
            </div>
          )}

          <div className={cn('space-y-0.5', isCollapsed && 'flex flex-col items-center')}>
            {NAV_ITEMS.map(({ to, icon, label, exact }) => (
              <SidebarNavItem
                key={to}
                to={to}
                icon={icon}
                label={label}
                exact={exact}
                collapsed={isCollapsed}
                badge={label === 'Tasks' ? waitingCount : undefined}
                isActivePath={isActive}
              />
            ))}
          </div>

          <div className={cn('my-3', isCollapsed ? 'mx-2 border-t border-[#E8E6E0]' : 'border-t border-[#E8E6E0]')} />

          {!isCollapsed && (
            <div className="mb-1 px-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                Operations
              </p>
            </div>
          )}

          <div className={cn('space-y-0.5', isCollapsed && 'flex flex-col items-center')}>
            {SECONDARY_ITEMS.map(({ to, icon, label, phase2 }) => (
              <SidebarNavItem
                key={to}
                to={to}
                icon={icon}
                label={label}
                phase2={phase2}
                collapsed={isCollapsed}
                isActivePath={isActive}
              />
            ))}
          </div>

          {projects.length > 0 && !isCollapsed && (
            <>
              <div className="my-3 border-t border-[#E8E6E0]" />
              <div className="mb-1 px-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                  Projects
                </p>
              </div>
              <div className="space-y-0.5">
                {projects.slice(0, 5).map((project) => (
                  <NavLink
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className={({ isActive: active }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] transition-colors',
                        active
                          ? 'bg-[#F4F1EA] text-text-primary font-medium'
                          : 'text-text-secondary hover:bg-[#F8F7F4] hover:text-text-primary'
                      )
                    }
                  >
                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[5px] bg-[#F4F1EA] text-[10px] font-bold text-text-secondary">
                      {project.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 truncate">{project.name}</span>
                  </NavLink>
                ))}
              </div>
            </>
          )}
        </nav>

        {/* Footer */}
        <div className={cn('border-t border-[#E8E6E0]', isCollapsed ? 'px-2 py-3' : 'px-3 py-3')}>
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-1">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-[8px] bg-[#FAFAF8] px-3 py-2">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-text-primary">Default</p>
                <p className="text-[11px] text-text-muted">Workspace</p>
              </div>
              <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live
              </span>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
