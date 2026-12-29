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
import { Tag } from '../ui/Tag'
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

/** A row of the menu, whether it leads to a page or to a project. */
function menuRowLook(selected: boolean) {
  return cn(
    'text-base transition-colors',
    selected
      ? 'bg-accent-light font-bold text-accent ring-1 ring-inset ring-accent/[0.14]'
      : 'font-medium text-text-secondary hover:bg-surface-muted hover:text-text-primary'
  )
}

function MenuHeading({ children, className }: { children: string; className?: string }) {
  return (
    <p className={cn('mb-1 px-2.5 text-xs font-semibold text-text-muted', className)}>{children}</p>
  )
}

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
          'relative flex items-center overflow-hidden',
          collapsed
            ? 'justify-center rounded-[10px] px-0 py-1.5'
            : 'min-h-9 gap-[11px] rounded-[8px] px-2.5',
          menuRowLook(active || isActivePath(to, exact))
        )
      }
    >
      {({ isActive: active }) => {
        const current = active || isActivePath(to, exact)
        return (
          <>
            <div
              className={cn(
                'relative flex shrink-0 items-center justify-center',
                collapsed && 'h-8 w-8',
                current ? 'text-accent-dark' : 'text-text-primary'
              )}
            >
              <Icon size={collapsed ? 17 : 16} strokeWidth={current ? 2.2 : 2} />
              {collapsed && badge != null && badge > 0 && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-surface bg-accent" />
              )}
            </div>

            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {badge != null && badge > 0 && (
                  <span
                    className={cn(
                      'min-w-[20px] rounded-full px-1.5 text-center text-xs font-bold',
                      current ? 'bg-accent text-accent-contrast' : 'bg-accent-light text-accent'
                    )}
                  >
                    {badge}
                  </span>
                )}
                {phase2 && <Tag>Soon</Tag>}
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
          className="fixed inset-0 z-30 bg-scrim backdrop-blur-[2px] lg:hidden"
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
                  <p className="font-display text-lg font-bold leading-tight tracking-[-0.01em] text-text-primary">
                    Dynamate
                  </p>
                  <p className="text-xs leading-tight text-text-muted">Console</p>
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
          {!isCollapsed && <MenuHeading className="mt-1">Menu</MenuHeading>}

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
                onExpand={onToggleCollapse}
                onTooltipShow={showTooltip}
                onTooltipHide={hideTooltip}
              />
            ))}
          </div>

          {!isCollapsed && <MenuHeading className="mt-4">Operations</MenuHeading>}
          {isCollapsed && <div className="my-2" />}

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
                onExpand={onToggleCollapse}
                onTooltipShow={showTooltip}
                onTooltipHide={hideTooltip}
              />
            ))}
          </div>

          {projects.length > 0 && !isCollapsed && (
            <>
              <MenuHeading className="mt-4">Software systems</MenuHeading>
              <div className="space-y-0.5">
                {projects.slice(0, 5).map((project) => (
                  <NavLink
                    key={project.id}
                    to={`/projects/${project.id}/overview`}
                    className={({ isActive: active }) =>
                      cn('flex min-h-9 items-center gap-2 rounded-[8px] px-2', menuRowLook(active))
                    }
                  >
                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[5px] bg-surface-muted text-xs font-bold text-text-secondary">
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
              'rounded-[8px] border px-2.5 py-1.5 text-xs font-medium shadow-lg animate-sidebar-tooltip-in',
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
