import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'

interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  width?: number
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 520,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose])

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40" onClick={onClose}>
          <div className="absolute inset-0 bg-black/15" />
        </div>
      )}
      <div
        className={cn(
          'fixed top-0 right-0 h-full z-50 bg-white border-l border-[#E8E6E0] flex flex-col',
          'transition-transform duration-250 ease-in-out',
          open ? 'translate-x-0' : 'translate-x-full'
        )}
        style={{ width }}
      >
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#E8E6E0] flex-shrink-0">
          <div>
            <h2 className="text-[16px] font-medium text-text-primary">{title}</h2>
            {subtitle && (
              <p className="text-[12px] text-text-secondary mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-primary transition-colors mt-0.5"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-[#E8E6E0] flex items-center justify-end gap-3 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </>
  )
}
