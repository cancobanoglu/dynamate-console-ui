import { cn } from '../../lib/utils'

interface ToggleSwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  size?: 'sm' | 'md'
  className?: string
}

export function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  size = 'md',
  className,
}: ToggleSwitchProps) {
  const sizes = {
    sm: { track: 'w-8 h-[18px]', thumb: 'h-3.5 w-3.5', translate: 'translate-x-[14px]' },
    md: { track: 'w-10 h-[22px]', thumb: 'h-[18px] w-[18px]', translate: 'translate-x-[18px]' },
  }

  const s = sizes[size]

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer rounded-full transition-colors duration-200',
        s.track,
        checked ? 'bg-accent' : 'bg-border-strong',
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block rounded-full bg-surface shadow-sm transition-transform duration-200',
          s.thumb,
          'translate-y-[2px] translate-x-[2px]',
          checked && s.translate
        )}
      />
    </button>
  )
}
