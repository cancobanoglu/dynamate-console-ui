import { useRef, useState, useEffect } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface RichSelectOption<T extends string = string> {
  value: T
  label: string
  description?: string
}

interface RichSelectProps<T extends string = string> {
  options: RichSelectOption<T>[]
  value: T | null
  onChange: (v: T | null) => void
  placeholder?: string
  nullable?: boolean
  nullLabel?: string
  className?: string
  error?: boolean
}

export function RichSelect<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  nullable = false,
  nullLabel = '— Use default —',
  className,
  error,
}: RichSelectProps<T>) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const selected = options.find((o) => o.value === value) ?? null

  const handleSelect = (v: T | null) => {
    onChange(v)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'input flex cursor-pointer items-center justify-between gap-2',
          open ? 'border-accent' : 'hover:border-text-muted',
          error && 'input-error'
        )}
      >
        <span
          className={cn(
            'truncate text-left',
            selected ? 'text-text-primary' : 'text-text-muted'
          )}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={14}
          className={cn(
            'flex-shrink-0 text-text-secondary transition-transform',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 bg-surface border border-border rounded-[8px] shadow-lg max-h-64 overflow-y-auto">
          {nullable && (
            <button
              type="button"
              onClick={() => handleSelect(null)}
              className={cn(
                'w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-bg transition-colors',
                value === null && 'bg-bg'
              )}
            >
              <span className="text-base italic text-text-muted">{nullLabel}</span>
              {value === null && <Check size={13} className="text-accent flex-shrink-0" />}
            </button>
          )}
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleSelect(opt.value)}
              className={cn(
                'w-full flex items-start justify-between px-3 py-2.5 text-left hover:bg-bg transition-colors gap-2',
                value === opt.value && 'bg-bg'
              )}
            >
              <span className="flex flex-col min-w-0">
                <span
                  className={cn(
                    'text-base text-text-primary',
                    value === opt.value ? 'font-bold' : 'font-medium'
                  )}
                >
                  {opt.label}
                </span>
                {opt.description && (
                  <span className="text-sm text-text-secondary">
                    {opt.description}
                  </span>
                )}
              </span>
              {value === opt.value && (
                <Check size={13} className="text-accent flex-shrink-0 mt-0.5" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
