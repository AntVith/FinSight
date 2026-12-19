import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LEVELS } from '../../utils/learnLevels'
import { LevelIcon } from './LevelIcon'

describe('LevelIcon', () => {
  it.each(LEVELS.map((level) => [level.id, level.name] as const))(
    'renders the %s stage labelled %s',
    (levelId, name) => {
      render(<LevelIcon levelId={levelId} />)
      expect(screen.getByRole('img', { name })).toBeInTheDocument()
    },
  )

  it('draws a different shape for each stage', () => {
    const markup = LEVELS.map((level) => {
      const { container, unmount } = render(<LevelIcon levelId={level.id} />)
      const html = container.innerHTML
      unmount()
      return html
    })
    expect(new Set(markup).size).toBe(LEVELS.length)
  })
})
