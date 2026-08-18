import { useState, useEffect, useRef, type ReactNode } from 'react'
import { MoreVertical } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface KebabMenuItem {
  label: string
  onClick: (e: React.MouseEvent) => void
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
}

interface KebabMenuProps {
  items: KebabMenuItem[]
  /** Extra classes for the trigger button */
  className?: string
}

/**
 * Reusable kebab (3-dot) dropdown menu.
 * Stops event propagation so it can be nested inside clickable cards/links.
 */
export function KebabMenu({ items, className }: KebabMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('click', handleOutside)
    return () => document.removeEventListener('click', handleOutside)
  }, [open])

  function toggleMenu(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    setOpen((v) => !v)
  }

  return (
    <div ref={containerRef} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={toggleMenu}
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-bg hover:text-text-primary',
          className
        )}
        aria-label="Open menu"
      >
        <MoreVertical size={15} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 min-w-[160px] rounded-[8px] border border-border bg-surface py-1 shadow-[0_4px_16px_rgba(0,0,0,0.10)]">
          {items.map((item, i) => (
            <button
              key={i}
              type="button"
              disabled={item.disabled}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setOpen(false)
                item.onClick(e)
              }}
              className={cn(
                'flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors',
                item.danger
                  ? 'text-red-600 hover:bg-red-50'
                  : 'text-text-primary hover:bg-bg',
                item.disabled && 'opacity-40 cursor-not-allowed pointer-events-none'
              )}
            >
              {item.icon && <span className="flex-shrink-0">{item.icon}</span>}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
