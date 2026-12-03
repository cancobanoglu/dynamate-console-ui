import { fireEvent, screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders, stubMatchMedia } from '../../test/render'
import { AppShell } from './AppShell'

vi.mock('../../lib/api', () => ({
  projectsApi: { list: vi.fn().mockResolvedValue({ items: [], total: 0 }) },
  tasksApi: { list: vi.fn().mockResolvedValue({ items: [], total: 0 }) },
}))

const mobileSidebarIsOpen = () =>
  screen.queryByRole('button', { name: 'Close sidebar overlay' }) !== null

function renderShell() {
  return renderWithProviders(
    <Routes>
      <Route element={<AppShell />}>
        <Route path="*" element={<p>page</p>} />
      </Route>
    </Routes>
  )
}

beforeEach(() => {
  stubMatchMedia(false) // phone-sized viewport
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AppShell on a phone-sized viewport', () => {
  it('opens the sidebar from the menu button', () => {
    renderShell()

    fireEvent.click(screen.getByRole('button', { name: 'Open sidebar' }))

    expect(mobileSidebarIsOpen()).toBe(true)
  })

  it('closes the sidebar after navigating to another page', () => {
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Open sidebar' }))

    fireEvent.click(screen.getByRole('link', { name: 'Tasks' }))

    expect(mobileSidebarIsOpen()).toBe(false)
  })
})
