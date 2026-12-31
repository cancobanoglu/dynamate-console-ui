import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { formatDistanceToNow, format } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function relativeTime(dateStr: string): string {
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true })
  } catch {
    return dateStr
  }
}

export function absoluteTime(dateStr: string): string {
  try {
    return format(new Date(dateStr), 'MMM d, yyyy HH:mm:ss')
  } catch {
    return dateStr
  }
}

/** A day the way the reader's language writes it out: January 7, 2027. */
export function longDate(dateStr: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(dateStr))
}

export function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

const AVATAR_COLORS = [
  { bg: '#EDE9FE', text: '#5B21B6' },
  { bg: '#DBEAFE', text: '#1E40AF' },
  { bg: '#D1FAE5', text: '#065F46' },
  { bg: '#FEF3C7', text: '#92400E' },
  { bg: '#FCE7F3', text: '#9D174D' },
  { bg: '#E0F2FE', text: '#0C4A6E' },
  { bg: '#F0FDF4', text: '#14532D' },
  { bg: '#FFF7ED', text: '#7C2D12' },
]

export function getAvatarColor(slug: string): { bg: string; text: string } {
  let hash = 0
  for (let i = 0; i < slug.length; i++) {
    hash = slug.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/[\s-_]+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

export function formatLogTimestamp(dateStr: string): string {
  try {
    return format(new Date(dateStr), 'HH:mm:ss')
  } catch {
    return dateStr
  }
}

/** Elapsed time as a stopwatch shows it: 0:07, 12:05, 1:02:05. */
export function elapsedClock(seconds: number): string {
  const two = (value: number) => String(value).padStart(2, '0')
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const rest = two(Math.floor(seconds) % 60)
  return hours > 0 ? `${hours}:${two(minutes)}:${rest}` : `${minutes}:${rest}`
}

const COMPACT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** A large count in a few characters: 918, 25K, 284.5K, 1.2M. */
export function compactCount(count: number): string {
  return COMPACT.format(count)
}

export function getActionColor(action: string): string {
  if (action.startsWith('workspace_')) return 'text-text-muted'
  if (action === 'agent_progress') return 'text-text-primary'
  if (action === 'task_completed') return 'text-status-done'
  if (action === 'task_failed') return 'text-status-failed'
  if (action === 'checkpoint_created') return 'text-status-waiting'
  if (action === 'agent_running') return 'text-status-running'
  return 'text-text-secondary'
}
