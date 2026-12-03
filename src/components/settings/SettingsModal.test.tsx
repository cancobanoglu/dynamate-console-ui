import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SettingsModal } from './SettingsModal'

const aboutTabIsShown = () => screen.queryByText('Resources') !== null

describe('SettingsModal', () => {
  it('opens on the default tab', () => {
    render(<SettingsModal open onClose={() => {}} />)

    expect(aboutTabIsShown()).toBe(false)
  })

  it('keeps the chosen tab when the parent re-renders while it is open', () => {
    const { rerender } = render(<SettingsModal open onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'About' }))

    // Parents pass inline callbacks, so every re-render hands over a new onClose.
    rerender(<SettingsModal open onClose={() => {}} />)

    expect(aboutTabIsShown()).toBe(true)
  })

  it('returns to the default tab when it is closed and opened again', () => {
    const onClose = () => {}
    const { rerender } = render(<SettingsModal open onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'About' }))

    rerender(<SettingsModal open={false} onClose={onClose} />)
    rerender(<SettingsModal open onClose={onClose} />)

    expect(aboutTabIsShown()).toBe(false)
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    render(<SettingsModal open onClose={onClose} />)

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledOnce()
  })
})
