import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useScrollLock } from './useScrollLock'

const Probe = ({ active }: { active: boolean }) => {
  useScrollLock(active)
  return null
}

describe('useScrollLock', () => {
  it('hides body overflow while active and restores the previous value', () => {
    document.body.style.overflow = 'scroll'
    const { rerender, unmount } = render(<Probe active={false} />)
    expect(document.body.style.overflow).toBe('scroll')
    rerender(<Probe active />)
    expect(document.body.style.overflow).toBe('hidden')
    rerender(<Probe active={false} />)
    expect(document.body.style.overflow).toBe('scroll')
    rerender(<Probe active />)
    unmount()
    expect(document.body.style.overflow).toBe('scroll')
    document.body.style.overflow = ''
  })
})
