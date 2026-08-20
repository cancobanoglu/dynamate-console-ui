import { Languages, Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type Theme } from '../../lib/theme'
import { useLanguage, useT, type Language } from '../../i18n/context'
import { cn } from '../../lib/utils'

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

const LANGUAGES: { value: Language; labelKey: 'settings.language.turkish' | 'settings.language.english' }[] = [
  { value: 'tr', labelKey: 'settings.language.turkish' },
  { value: 'en', labelKey: 'settings.language.english' },
]

export function AppearanceTab() {
  const { theme, setTheme } = useTheme()
  const { language, setLanguage } = useLanguage()
  const t = useT()

  return (
    <div className="space-y-6">
      <div>
        <p className="flex items-center gap-1.5 text-[14px] font-semibold text-text-primary">
          <Languages size={14} />
          {t('settings.language.title')}
        </p>
        <p className="mt-0.5 text-[13px] text-text-secondary">
          {t('settings.language.description')}
        </p>
      </div>

      <div className="flex gap-2">
        {LANGUAGES.map(({ value, labelKey }) => {
          const active = language === value
          return (
            <button
              key={value}
              type="button"
              onClick={() => setLanguage(value)}
              className={cn(
                'flex-1 rounded-[10px] border px-3 py-3 text-[13px] font-medium transition-all',
                active
                  ? 'border-accent bg-accent-light text-accent shadow-sm ring-1 ring-accent/20'
                  : 'border-border bg-surface text-text-secondary hover:border-border-strong hover:bg-surface-muted'
              )}
            >
              {t(labelKey)}
            </button>
          )
        })}
      </div>

      <hr className="border-border" />

      <div>
        <p className="text-[14px] font-semibold text-text-primary">Theme</p>
        <p className="mt-0.5 text-[13px] text-text-secondary">
          Choose how the interface looks. "System" follows your OS preference.
        </p>
      </div>

      <div className="flex gap-2">
        {OPTIONS.map(({ value, label, icon: Icon }) => {
          const active = theme === value
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              className={cn(
                'flex flex-1 flex-col items-center gap-2 rounded-[10px] border px-3 py-4 text-[13px] font-medium transition-all',
                active
                  ? 'border-accent bg-accent-light text-accent shadow-sm ring-1 ring-accent/20'
                  : 'border-border bg-surface text-text-secondary hover:border-border-strong hover:bg-surface-muted'
              )}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
              {label}
            </button>
          )
        })}
      </div>

      <div className="h-px bg-border" />

      <div>
        <p className="text-[14px] font-semibold text-text-primary">Typography</p>
        <p className="mt-0.5 text-[13px] text-text-secondary">
          Page headings use <span className="font-display font-semibold">Space Grotesk</span>; body
          text uses <span className="font-semibold">Plus Jakarta Sans</span>; code uses{' '}
          <code className="font-mono text-[12px]">JetBrains Mono</code>.
        </p>
      </div>

      <p className="text-[11px] text-text-muted">
        Additional appearance controls (sidebar density, compact mode) are coming soon.
      </p>
    </div>
  )
}
