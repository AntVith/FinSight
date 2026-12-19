import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ProgressRing } from './ProgressRing'

describe('ProgressRing', () => {
  it('is decorative and fills in proportion to progress', () => {
    const { container } = render(<ProgressRing done={3} total={6} />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    const fill = container.querySelectorAll('circle')[1]
    const circumference = 2 * Math.PI * 11
    expect(Number(fill.getAttribute('stroke-dashoffset'))).toBeCloseTo(circumference / 2)
  })

  it('animates only when motion is allowed', () => {
    const { container } = render(<ProgressRing done={1} total={2} />)
    const fill = container.querySelectorAll('circle')[1]
    expect(fill.getAttribute('class')).toContain('motion-safe:transition')
    expect(fill.getAttribute('class')).not.toMatch(/(^|\s)transition/)
  })

  it('handles an empty track', () => {
    const { container } = render(<ProgressRing done={0} total={0} />)
    expect(container.querySelectorAll('circle')[1]).toHaveAttribute('stroke-dashoffset')
  })
})
