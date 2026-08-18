import type { ReactNode } from 'react'

interface TabSectionProps {
  title?: string
  description?: string
  actions?: ReactNode
  children: ReactNode
  /** Removes the default body padding — useful when content is a table or full-bleed list */
  flush?: boolean
}

/**
 * Standard section wrapper used inside every ProjectDetail tab.
 * Provides consistent header (title + description + actions) and body padding.
 */
export function TabSection({ title, description, actions, children, flush = false }: TabSectionProps) {
  const hasHeader = title || description || actions

  return (
    <div className="card p-0 overflow-hidden">
      {hasHeader && (
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[15px] font-semibold text-text-primary mb-0">{title}</h2>
            )}
            {description && (
              <p className="text-[12px] text-text-muted mt-0.5">{description}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
        </div>
      )}
      <div className={flush ? '' : 'px-5 py-4'}>{children}</div>
    </div>
  )
}
