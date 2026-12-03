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

  it('falls back to "Pending" for a status the console does not know yet', () => {
    render(<StatusBadge status={'archived' as TaskStatus} />)

    expect(screen.getByText('Pending')).toBeInTheDocument()
  })
})
