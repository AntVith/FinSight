import { beforeEach, describe, expect, it, vi } from 'vitest'

const renderSpy = vi.hoisted(() => vi.fn())
const createRootSpy = vi.hoisted(() => vi.fn())

vi.mock('react-dom/client', () => ({ createRoot: createRootSpy }))
vi.mock('./App.tsx', () => ({ App: () => null }))
vi.mock('./index.css', () => ({}))

describe('main bootstrap', () => {
  beforeEach(() => {
    vi.resetModules()
    renderSpy.mockReset()
    createRootSpy.mockReset()
    createRootSpy.mockReturnValue({ render: renderSpy })
    document.body.innerHTML = '<div id="root"></div>'
  })

  it('mounts the app into the root element', async () => {
    await import('./main')

    const rootElement = document.getElementById('root')
    expect(createRootSpy).toHaveBeenCalledWith(rootElement)
    expect(renderSpy).toHaveBeenCalledTimes(1)
  })
})
