import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { installViewport, resizeViewport, resetViewport } from '../test/viewport'
import { MD_AND_UP_QUERY, useMediaQuery } from './useMediaQuery'

const Probe = ({ fallback }: { fallback?: boolean }) => (
  <p>{useMediaQuery(MD_AND_UP_QUERY, fallback) ? 'wide' : 'narrow'}</p>
)

describe('useMediaQuery', () => {
  afterEach(() => resetViewport())

  it('reports the current match and follows viewport changes', () => {
    installViewport(390)
    render(<Probe />)
    expect(screen.getByText('narrow')).toBeInTheDocument()
    resizeViewport(1024)
    expect(screen.getByText('wide')).toBeInTheDocument()
    resizeViewport(500)
    expect(screen.getByText('narrow')).toBeInTheDocument()
  })

  it('uses the fallback when matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined)
    render(<Probe fallback />)
    expect(screen.getByText('wide')).toBeInTheDocument()
  })
})
