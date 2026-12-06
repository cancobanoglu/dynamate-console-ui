import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { SettingsModal } from '../settings/SettingsModal'

const DESKTOP_BREAKPOINT = '(min-width: 1024px)'
const SIDEBAR_COLLAPSED_KEY = 'dynamate.sidebar.collapsed'
const SIDEBAR_EXPANDED_WIDTH = 260
const SIDEBAR_COLLAPSED_WIDTH = 68

const PAGE_TITLES = [
  { match: '/', label: 'Dashboard', exact: true },
  { match: '/tasks', label: 'Tasks' },
  { match: '/agents', label: 'Agents' },
  { match: '/projects', label: 'Projects' },
  { match: '/change-sets', label: 'Change Sets' },
  { match: '/releases', label: 'Release Workspace' },
  { match: '/connections', label: 'Connections' },
  { match: '/rules', label: 'Automation Rules' },
  { match: '/setup', label: 'Setup & Diagnostics' },
]

export function AppShell() {
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [shownPath, setShownPath] = useState(location.pathname)
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Navigating to another page closes the mobile sidebar.
  if (location.pathname !== shownPath) {
    setShownPath(location.pathname)
    setMobileOpen(false)
  }
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP_BREAKPOINT).matches)
  const [collapsed, setCollapsed] = useState(() => {
    const stored = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY)
    return stored === 'true'
  })

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_BREAKPOINT)
    const updateViewport = (event?: MediaQueryListEvent) => {
      const matches = event?.matches ?? mediaQuery.matches
      setIsDesktop(matches)
      if (matches) {
        setMobileOpen(false)
      }
    }

    updateViewport()
    mediaQuery.addEventListener('change', updateViewport)
    return () => mediaQuery.removeEventListener('change', updateViewport)
  }, [])

  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed))
  }, [collapsed])

  const currentPageTitle = useMemo(() => {
    const match = PAGE_TITLES.find((page) =>
      page.exact ? location.pathname === page.match : location.pathname.startsWith(page.match)
    )
    return match?.label ?? 'Dynamate Console'
  }, [location.pathname])

  // Task detail and the release workspace are full-bleed; the project workspace
  // needs extra room for its section rail, everything else stays readable at 1200.
  const contentWidthClass = useMemo(() => {
    const padding = 'px-4 py-4 sm:px-6 lg:px-8 lg:py-5'
    if (/^\/tasks\/[^/]+/.test(location.pathname)) {
      return padding
    }
    if (/^\/projects\/[^/]+\/.+/.test(location.pathname) || /\/workspace$/.test(location.pathname)) {
      return 'p-0'
    }
    return `mx-auto max-w-[1200px] ${padding}`
  }, [location.pathname])

  const sidebarWidth = isDesktop
    ? collapsed
      ? SIDEBAR_COLLAPSED_WIDTH
      : SIDEBAR_EXPANDED_WIDTH
    : 0

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <Sidebar
        collapsed={collapsed}
        isDesktop={isDesktop}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onToggleCollapse={() => setCollapsed((value) => !value)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* The shell is a fixed frame and this is the only thing that scrolls.
          It was marked `overflow-y-auto` already, but with `min-h-screen` it grew
          to the height of its content and so never scrolled — the page did, and
          every `sticky` inside it scrolled away with the page. A real height is
          what makes the section rail hold its place. */}
      <main
        className="h-screen flex-1 overflow-y-auto transition-[margin] duration-300"
        style={{ marginLeft: sidebarWidth }}
      >
        <div className="sticky top-0 z-20 border-b border-border bg-canvas/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">
                Dynamate
              </p>
              <p className="text-[15px] font-semibold text-text-primary">{currentPageTitle}</p>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
              className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-border bg-surface text-text-primary shadow-sm transition-colors hover:bg-surface-muted"
            >
              <Menu size={18} />
            </button>
          </div>
        </div>

        <div className={contentWidthClass}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
