import { getAvatarColor, getInitials } from '../../lib/utils'
import { cn } from '../../lib/utils'

interface AgentAvatarProps {
  slug: string
  name?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE = {
  sm: 'w-6 h-6 text-xs',
  md: 'w-8 h-8 text-xs',
  lg: 'w-10 h-10 text-base',
}

export function AgentAvatar({ slug, name, size = 'md', className }: AgentAvatarProps) {
  const { bg, text } = getAvatarColor(slug)
  const initials = getInitials(name ?? slug)

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full font-medium flex-shrink-0',
        SIZE[size],
        className
      )}
      style={{ backgroundColor: bg, color: text }}
    >
      {initials}
    </span>
  )
}
