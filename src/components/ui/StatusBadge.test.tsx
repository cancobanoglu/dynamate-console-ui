import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TaskStatus } from '../../types'
import { StatusBadge } from './StatusBadge'

describe('StatusBadge', () => {
  it.each<[TaskStatus, string]>([
    ['pending', 'Pending'],
    ['running', 'Running'],
    ['waiting_human', 'Waiting'],
    ['done', 'Done'],
    ['failed', 'Failed'],
    ['cancelled', 'Cancelled'],
  ])('labels a %s task as "%s"', (status, label) => {
    render(<StatusBadge status={status} />)

    expect(screen.getByText(label)).toBeInTheDocument()
  })

  // The colours of "done" and "running" are close, so the icon has to tell them apart.
  it('gives every status an icon of its own', () => {
    const iconOf = (status: TaskStatus) => {
      const { container, unmount } = render(<StatusBadge status={status} />)
      const shape = container.querySelector('svg')?.innerHTML
      unmount()
      return shape
    }
    const statuses: TaskStatus[] = ['pending', 'running', 'waiting_human', 'done', 'failed', 'cancelled']
    const icons = statuses.map(iconOf)

    expect(icons).not.toContain(undefined)
    expect(new Set(icons).size).toBe(statuses.length)
  })

  it('turns the running icon only for people who have not asked for less motion', () => {
    const { container } = render(<StatusBadge status="running" />)

    expect(container.querySelector('svg')).toHaveClass('motion-safe:animate-spin')
    expect(container.querySelector('svg')).not.toHaveClass('animate-spin')
  })

  it('falls back to "Pending" for a status the console does not know yet', () => {
    render(<StatusBadge status={'archived' as TaskStatus} />)

    expect(screen.getByText('Pending')).toBeInTheDocument()
  })
})
