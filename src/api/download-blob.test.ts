import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadBlob } from './download-blob'

describe('downloadBlob', () => {
  const link = { href: '', download: '', click: vi.fn() }
  const createElement = vi.fn(() => link)
  const createObjectURL = vi.fn(() => 'blob:report')
  const revokeObjectURL = vi.fn()
  const blob = new Blob(['x'])

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('document', { createElement })
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    link.href = ''
    link.download = ''
  })

  it('clicks a link to the object URL named after the file, revokes the URL afterwards', () => {
    downloadBlob({ blob, filename: 'report.xlsx' }, 'fallback.xlsx')

    expect(createElement).toHaveBeenCalledWith('a')
    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(link.href).toBe('blob:report')
    expect(link.download).toBe('report.xlsx')
    expect(link.click).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:report')
  })

  it('falls back to the given name when the server sent none', () => {
    downloadBlob({ blob, filename: undefined }, 'fallback.xlsx')
    expect(link.download).toBe('fallback.xlsx')
  })
})
