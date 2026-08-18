import { ExternalLink } from 'lucide-react'
import logoUrl from '../../assets/dynamate_ai_logo_exact.svg'

const APP_VERSION = '0.1.0'

export function AboutTab() {
  return (
    <div className="space-y-6">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <img src={logoUrl} alt="Dynamate" className="h-10 w-10 object-contain" />
        <div>
          <p
            className="font-display text-[18px] font-bold tracking-tight text-text-primary"
          >
            Dynamate Console
          </p>
          <p className="text-[12px] text-text-muted">v{APP_VERSION}</p>
        </div>
      </div>

      <div className="h-px bg-border" />

      <div className="space-y-2 text-[13px] text-text-secondary">
        <div className="flex justify-between">
          <span className="text-text-muted">Version</span>
          <span className="font-mono text-text-primary">{APP_VERSION}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Environment</span>
          <span className="font-mono text-text-primary">{import.meta.env.MODE}</span>
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* Links */}
      <div className="space-y-2">
        <p className="text-[13px] font-semibold text-text-primary">Resources</p>
        {[
          { label: 'Documentation', href: '#' },
          { label: 'Changelog', href: '#' },
          { label: 'Support', href: '#' },
        ].map(({ label, href }) => (
          <a
            key={label}
            href={href}
            className="flex items-center gap-1.5 text-[13px] text-accent hover:underline"
          >
            <ExternalLink size={13} />
            {label}
          </a>
        ))}
      </div>

      <p className="text-[11px] text-text-muted">
        © {new Date().getFullYear()} Dynamate AI. All rights reserved.
      </p>
    </div>
  )
}
