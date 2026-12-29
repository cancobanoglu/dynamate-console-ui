import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ActiveTag } from './ActiveTag'

describe('ActiveTag', () => {
  it('says whether something is in use', () => {
    const { rerender } = render(<ActiveTag active />)
    expect(screen.getByText('Active')).toBeInTheDocument()

    rerender(<ActiveTag active={false} />)
    expect(screen.getByText('Inactive')).toBeInTheDocument()
  })

  it('gives each state an icon of its own, so that colour is not the only sign', () => {
    const iconOf = (active: boolean) =>
      render(<ActiveTag active={active} />).container.querySelector('svg')?.innerHTML

    const [whenActive, whenInactive] = [iconOf(true), iconOf(false)]

    expect(whenActive).toBeDefined()
    expect(whenInactive).toBeDefined()
    expect(whenActive).not.toBe(whenInactive)
  })
})
