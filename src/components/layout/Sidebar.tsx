import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  ListTodo,
  Bot,
  FolderGit2,
  Key,
  Cpu,
  Zap,
  Activity,
  ChevronLeft,
  ChevronsRight,
  X,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useQuery } from '@tanstack/react-query'
import { projectsApi, tasksApi } from '../../lib/api'
import logoLightUrl from '../../assets/light_mode_logo_1.png'
import logoDarkUrl from '../../assets/dark_mode_logo_1.png'
import { ProfileCard } from './ProfileCard'

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { to: '/tasks', icon: ListTodo, label: 'Tasks' },
  { to: '/agents', icon: Bot, label: 'Agents' },
  { to: '/projects', icon: FolderGit2, label: 'Projects' },
  { to: '/connections', icon: Key, label: 'Connections' },
  { to: '/models', icon: Cpu, label: 'Models' },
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
  onOpenSettings: () => void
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
  onExpand: () => void
  onTooltipShow: (label: string, top: number, active: boolean) => void
  onTooltipHide: () => void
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
  onExpand,
  onTooltipShow,
  onTooltipHide,
}: SidebarNavItemProps) {
  return (
    <NavLink
      to={to}
      end={exact}
      aria-label={label}
      onMouseEnter={(event) => {
        if (!collapsed) return
        const rect = event.currentTarget.getBoundingClientRect()
        const active = isActivePath(to, exact)
        onTooltipShow(label, rect.top + rect.height / 2, active)
      }}
      onMouseLeave={() => {
        if (!collapsed) return
        onTooltipHide()
      }}
      onFocus={(event) => {
        if (!collapsed) return
        const rect = event.currentTarget.getBoundingClientRect()
        const active = isActivePath(to, exact)
        onTooltipShow(label, rect.top + rect.height / 2, active)
      }}
      onBlur={() => {
        if (!collapsed) return
        onTooltipHide()
      }}
      onClick={(event) => {
        if (collapsed) {
          event.preventDefault()
          onTooltipHide()
          onExpand()
        }
      }}
      className={({ isActive: active }) =>
        cn(
          'group relative flex items-center overflow-hidden text-[13px] transition-all duration-200',
          collapsed
            ? 'justify-center rounded-[10px] px-0 py-1.5'
            : 'gap-2.5 rounded-[8px] px-3 py-1.5',
          active || isActivePath(to, exact)
            ? 'bg-accent-light text-accent font-semibold shadow-sm ring-1 ring-accent/20'
            : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
        )
      }
    >
      {({ isActive: active }) => {
        const current = active || isActivePath(to, exact)
        return (
          <>
            {current && (
              <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" />
            )}

            <div
              className={cn(
                'relative flex items-center justify-center transition-colors',
                collapsed ? 'h-8 w-8' : 'h-7 w-7 rounded-[6px]',
                current ? 'text-accent-dark' : 'text-text-primary'
              )}
            >
              <Icon size={collapsed ? 17 : 16} strokeWidth={current ? 2.2 : 2} />
              {collapsed && badge != null && badge > 0 && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-accent" />
              )}
            </div>

            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {badge != null && badge > 0 && (
                  <span
                    className={cn(
                      'min-w-[20px] rounded-full px-1.5 py-px text-center text-[10px] font-semibold leading-[16px]',
                      current ? 'bg-accent text-white' : 'bg-accent-light text-accent'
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
                        ? 'border-accent/20 bg-accent/10 text-accent'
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
  onOpenSettings,
}: SidebarProps) {
  const location = useLocation()
  const [tooltip, setTooltip] = useState<{ label: string; top: number; active: boolean } | null>(null)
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
  const [wasCollapsed, setWasCollapsed] = useState(isCollapsed)
  const showTooltip = (label: string, top: number, active: boolean) =>
    setTooltip({ label, top, active })
  const hideTooltip = () => setTooltip(null)

  // Expanding drops any open tooltip, so it can't reappear on the next collapse.
  if (isCollapsed !== wasCollapsed) {
    setWasCollapsed(isCollapsed)
    if (!isCollapsed) setTooltip(null)
  }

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
          'fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-border bg-surface transition-all duration-300',
          isDesktop ? 'translate-x-0' : open ? 'translate-x-0' : '-translate-x-full',
          isDesktop
            ? isCollapsed ? 'w-[68px]' : 'w-[260px]'
            : 'w-[280px]'
        )}
      >
        {/* Header */}
        <div className={cn('border-b border-border', isCollapsed ? 'px-0 py-3' : 'px-4 py-3')}>
          {isCollapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="group mx-auto flex flex-col items-center gap-1.5"
            >
              <div className="relative flex h-9 w-9 items-center justify-center transition-transform group-hover:scale-105">
                <img src={logoLightUrl} alt="Dynamate" className="h-full w-full object-contain dark:hidden" />
                <img src={logoDarkUrl} alt="Dynamate" className="h-full w-full object-contain hidden dark:block" />
              </div>
              <ChevronsRight size={12} className="text-text-muted transition-colors group-hover:text-text-primary" />
            </button>
          ) : (
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={logoLightUrl}
                  alt="Dynamate"
                  className="h-8 w-auto shrink-0 dark:hidden"
                />
                <img
                  src={logoDarkUrl}
                  alt="Dynamate"
                  className="h-8 w-auto shrink-0 hidden dark:block"
                />
                <div className="min-w-0">
                  <p style={{ fontFamily: "'Space Grotesk', sans-serif" }} className="text-[17px] font-bold tracking-[-0.01em] text-text-primary leading-tight">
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
                  className="flex h-7 w-7 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary"
                >
                  <ChevronLeft size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sidebar"
                  className="flex h-7 w-7 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary lg:hidden"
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
            'flex-1 overflow-y-auto overflow-x-hidden py-2',
            isCollapsed ? 'px-2' : 'px-3'
          )}
        >
          {!isCollapsed && (
            <div className="mb-0.5 px-2 pt-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                Menu
              </p>
            </div>
          )}

          <div className={cn('space-y-px', isCollapsed && 'flex flex-col items-center')}>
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
                onExpand={onToggleCollapse}
                onTooltipShow={showTooltip}
                onTooltipHide={hideTooltip}
              />
            ))}
          </div>

          {!isCollapsed && (
            <div className="mb-0.5 mt-4 px-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                Operations
              </p>
            </div>
          )}
          {isCollapsed && <div className="my-2" />}

          <div className={cn('space-y-px', isCollapsed && 'flex flex-col items-center')}>
            {SECONDARY_ITEMS.map(({ to, icon, label, phase2 }) => (
              <SidebarNavItem
                key={to}
                to={to}
                icon={icon}
                label={label}
                phase2={phase2}
                collapsed={isCollapsed}
                isActivePath={isActive}
                onExpand={onToggleCollapse}
                onTooltipShow={showTooltip}
                onTooltipHide={hideTooltip}
              />
            ))}
          </div>

          {projects.length > 0 && !isCollapsed && (
            <>
              <div className="mb-0.5 mt-4 px-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                  Software systems
                </p>
              </div>
              <div className="space-y-px">
                {projects.slice(0, 5).map((project) => (
                  <NavLink
                    key={project.id}
                    to={`/projects/${project.id}/overview`}
                    className={({ isActive: active }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-[8px] px-3 py-1.5 text-[13px] transition-colors',
                        active
                          ? 'bg-accent-light text-accent font-semibold shadow-sm ring-1 ring-accent/20'
                          : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                      )
                    }
                  >
                    <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-[4px] bg-surface-muted text-[10px] font-bold text-text-secondary">
                      {project.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 truncate">{project.name}</span>
                  </NavLink>
                ))}
              </div>
            </>
          )}
        </nav>

        {/* Footer — Profile Card */}
        <div className={cn('border-t border-border', isCollapsed ? 'px-2 py-3' : 'px-3 py-3')}>
          <ProfileCard collapsed={isCollapsed} onOpenSettings={onOpenSettings} />
        </div>
      </aside>

      {isCollapsed && tooltip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed left-[84px] z-[70] -translate-y-1/2"
          style={{ top: tooltip.top }}
        >
          <div
            className={cn(
              'absolute left-[-5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-b border-l',
              tooltip.active ? 'border-accent/30 bg-accent-light' : 'border-border bg-surface'
            )}
          />
          <div
            className={cn(
              'rounded-[8px] border px-2.5 py-1.5 text-[12px] font-medium shadow-lg animate-sidebar-tooltip-in',
              tooltip.active
                ? 'border-accent/30 bg-accent-light text-accent'
                : 'border-border bg-surface text-text-primary'
            )}
          >
            {tooltip.label}
          </div>
        </div>
      )}
    </>
  )
}
