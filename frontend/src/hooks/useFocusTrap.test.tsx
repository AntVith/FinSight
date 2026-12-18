import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef } from 'react'
import { describe, expect, it } from 'vitest'

import { useFocusTrap } from './useFocusTrap'

const Harness = ({ active }: { active: boolean }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  useFocusTrap(containerRef, active)
  return (
    <>
      <button type="button">outside</button>
      <div ref={containerRef}>
        <button type="button">first</button>
        <a href="/x">last</a>
      </div>
    </>
  )
}

describe('useFocusTrap', () => {
  it('wraps Tab and Shift+Tab inside the container', async () => {
    const user = userEvent.setup()
    render(<Harness active />)
    screen.getByRole('button', { name: 'first' }).focus()
    await user.tab()
    expect(screen.getByRole('link', { name: 'last' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'first' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('link', { name: 'last' })).toHaveFocus()
  })

  it('pulls focus in when it starts outside the container', async () => {
    const user = userEvent.setup()
    render(<Harness active />)
    screen.getByRole('button', { name: 'outside' }).focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'first' })).toHaveFocus()
  })

  it('does nothing while inactive', async () => {
    const user = userEvent.setup()
    render(<Harness active={false} />)
    screen.getByRole('link', { name: 'last' }).focus()
    await user.tab()
    expect(document.body).toHaveFocus()
  })
})
