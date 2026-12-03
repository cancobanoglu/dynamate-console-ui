import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders, stubMatchMedia } from '../../test/render'
import { Sidebar } from './Sidebar'

vi.mock('../../lib/api', () => ({
  projectsApi: { list: vi.fn().mockResolvedValue({ items: [], total: 0 }) },
  tasksApi: { list: vi.fn().mockResolvedValue({ items: [], total: 0 }) },
}))

const noop = () => {}

function desktopSidebar({ collapsed }: { collapsed: boolean }) {
  return (
    <Sidebar
      collapsed={collapsed}
      isDesktop
      open={false}
      onClose={noop}
      onToggleCollapse={noop}
      onOpenSettings={noop}
    />
  )
}

beforeEach(() => {
  stubMatchMedia(true)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Sidebar on desktop', () => {
  it('names the page in a tooltip when hovering a collapsed nav item', () => {
    renderWithProviders(desktopSidebar({ collapsed: true }))

    fireEvent.mouseEnter(screen.getByRole('link', { name: 'Tasks' }))

    expect(screen.getByRole('tooltip')).toHaveTextContent('Tasks')
  })

  it('does not bring an old tooltip back after expanding and collapsing again', () => {
    const { rerender } = renderWithProviders(desktopSidebar({ collapsed: true }))
    fireEvent.mouseEnter(screen.getByRole('link', { name: 'Tasks' }))

    rerender(desktopSidebar({ collapsed: false }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    rerender(desktopSidebar({ collapsed: true }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
