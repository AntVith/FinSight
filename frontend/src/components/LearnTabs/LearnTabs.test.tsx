import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LearnTabs } from './LearnTabs'

const tabs = [
  { slug: 'you', label: 'You' },
  { slug: 'money', label: 'Money foundations' },
]

const mockGeometry = (scrollWidth: number, clientWidth: number) => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth)
}

describe('LearnTabs scroll cue', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows no fade when every tab fits', () => {
    mockGeometry(300, 300)
    render(<LearnTabs tabs={tabs} selected="you" onSelect={() => undefined} />)
    expect(screen.queryByTestId('learn-tabs-fade-end')).not.toBeInTheDocument()
    expect(screen.queryByTestId('learn-tabs-fade-start')).not.toBeInTheDocument()
  })

  it('shows an end fade when tabs overflow, then a start fade once scrolled to the end', () => {
    mockGeometry(600, 300)
    render(<LearnTabs tabs={tabs} selected="you" onSelect={() => undefined} />)
    expect(screen.getByTestId('learn-tabs-fade-end')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByTestId('learn-tabs-fade-start')).not.toBeInTheDocument()

    const list = screen.getByRole('tablist')
    list.scrollLeft = 300
    fireEvent.scroll(list)
    expect(screen.queryByTestId('learn-tabs-fade-end')).not.toBeInTheDocument()
    expect(screen.getByTestId('learn-tabs-fade-start')).toBeInTheDocument()
  })

  it('keeps the cues out of the tab list accessibility tree', () => {
    mockGeometry(600, 300)
    render(<LearnTabs tabs={tabs} selected="you" onSelect={() => undefined} />)
    expect(screen.getAllByRole('tab')).toHaveLength(2)
  })
})
