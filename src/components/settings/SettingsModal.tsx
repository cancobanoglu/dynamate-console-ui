import { useEffect, useState } from 'react'
import { X, User, Palette, Coins, Info } from 'lucide-react'
import { cn } from '../../lib/utils'
import { ProfileTab } from './ProfileTab'
import { AppearanceTab } from './AppearanceTab'
import { UsageTab } from './UsageTab'
import { AboutTab } from './AboutTab'

type TabId = 'profile' | 'appearance' | 'usage' | 'about'

const TABS: { id: TabId; label: string; icon: typeof User }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'usage', label: 'Usage & Tokens', icon: Coins },
  { id: 'about', label: 'About', icon: Info },
]

interface SettingsModalProps {
  open: boolean
  onClose: () => void
  defaultTab?: TabId
}

export function SettingsModal({ open, onClose, defaultTab = 'profile' }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabId>(defaultTab)
  const [wasOpen, setWasOpen] = useState(open)

  // Start on the default tab each time the modal opens — not on every re-render.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setActiveTab(defaultTab)
  }

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  const TabContent = {
    profile: ProfileTab,
    appearance: AppearanceTab,
    usage: UsageTab,
    about: AboutTab,
  }[activeTab]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-[#0F0F0E]/40 backdrop-blur-[2px]" />

      {/* Panel — fixed dimensions so tabs don't resize the dialog */}
      <div
        className="relative flex w-full max-w-[680px] overflow-hidden rounded-[14px] border border-border bg-surface shadow-2xl"
        style={{ height: '520px' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left tab rail */}
        <div className="flex w-[188px] shrink-0 flex-col border-r border-border bg-surface-muted">
          <div className="px-4 pb-2 pt-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
              Settings
            </p>
          </div>

          <nav className="flex-1 space-y-0.5 px-2 pb-4">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] transition-colors',
                    active
                      ? 'bg-accent-light font-semibold text-accent'
                      : 'text-text-secondary hover:bg-border hover:text-text-primary'
                  )}
                >
                  <Icon size={15} strokeWidth={active ? 2.2 : 1.8} />
                  {label}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Right content pane — fills fixed height, content scrolls internally */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
            <p className="font-display text-[16px] font-semibold text-text-primary">
              {TABS.find((t) => t.id === activeTab)?.label}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            <TabContent />
          </div>
        </div>
      </div>
    </div>
  )
}
