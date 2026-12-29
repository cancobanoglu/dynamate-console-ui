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
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 py-4 border-b border-border">
          <div className="min-w-40 flex-1">
            {title && (
              <h2>{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-sm text-text-secondary">{description}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? 'overflow-x-auto' : 'px-5 py-4'}>{children}</div>
    </div>
  )
}
