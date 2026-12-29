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
          <p className="font-display text-lg font-bold tracking-tight text-text-primary">
            Dynamate Console
          </p>
          <p className="text-sm text-text-secondary">v{APP_VERSION}</p>
        </div>
      </div>

      <div className="h-px bg-border" />

      <div className="space-y-2 text-text-secondary">
        <div className="flex justify-between">
          <span>Version</span>
          <span className="font-mono text-sm leading-5 text-text-primary">{APP_VERSION}</span>
        </div>
        <div className="flex justify-between">
          <span>Environment</span>
          <span className="font-mono text-sm leading-5 text-text-primary">{import.meta.env.MODE}</span>
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* Links */}
      <div className="space-y-2">
        <p className="font-bold text-text-primary">Resources</p>
        {[
          { label: 'Documentation', href: '#' },
          { label: 'Changelog', href: '#' },
          { label: 'Support', href: '#' },
        ].map(({ label, href }) => (
          <a
            key={label}
            href={href}
            className="flex items-center gap-1.5 text-accent hover:underline"
          >
            <ExternalLink size={13} />
            {label}
          </a>
        ))}
      </div>

      <p className="text-sm text-text-secondary">
        © {new Date().getFullYear()} Dynamate AI. All rights reserved.
      </p>
    </div>
  )
}
