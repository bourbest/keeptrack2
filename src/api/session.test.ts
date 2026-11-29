import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpError } from '@src/errors/http-error'
import { setReauthenticate, withSession } from './session'

describe('session', () => {
  let unregister: (() => void) | undefined
  afterEach(() => {
    unregister?.()
    unregister = undefined
  })

  const unauthorized = () => new HttpError('Unauthorized', 401)

  it('returns the result of a call that succeeds', async () => {
    const reauthenticate = vi.fn()
    unregister = setReauthenticate(reauthenticate)
    await expect(withSession(() => Promise.resolve('ok'))).resolves.toBe('ok')
    expect(reauthenticate).not.toHaveBeenCalled()
  })

  it('replays a call once the user signed in again', async () => {
    const reauthenticate = vi.fn().mockResolvedValue(true)
    unregister = setReauthenticate(reauthenticate)
    const call = vi.fn().mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce('ok')
    await expect(withSession(call)).resolves.toBe('ok')
    expect(call).toHaveBeenCalledTimes(2)
    expect(reauthenticate).toHaveBeenCalledTimes(1)
  })

  it('rejects with the 401 when the user gives up', async () => {
    unregister = setReauthenticate(() => Promise.resolve(false))
    const error = unauthorized()
    const call = vi.fn().mockRejectedValue(error)
    await expect(withSession(call)).rejects.toBe(error)
    expect(call).toHaveBeenCalledTimes(1)
  })

  it('rejects with the 401 of the replayed call', async () => {
    unregister = setReauthenticate(() => Promise.resolve(true))
    const second = unauthorized()
    const call = vi.fn().mockRejectedValueOnce(unauthorized()).mockRejectedValueOnce(second)
    await expect(withSession(call)).rejects.toBe(second)
    expect(call).toHaveBeenCalledTimes(2)
  })

  it('shares one prompt between concurrent 401s, and prompts again later', async () => {
    let answer: (signedIn: boolean) => void = () => undefined
    const reauthenticate = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)))
    unregister = setReauthenticate(reauthenticate)
    const calls = [1, 2].map(() => vi.fn().mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce('ok'))
    const results = Promise.all(calls.map((call) => withSession(call)))
    await vi.waitFor(() => expect(reauthenticate).toHaveBeenCalledTimes(1))
    answer(true)
    await expect(results).resolves.toEqual(['ok', 'ok'])
    expect(reauthenticate).toHaveBeenCalledTimes(1)

    const later = vi.fn().mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce('again')
    const second = withSession(later)
    await vi.waitFor(() => expect(reauthenticate).toHaveBeenCalledTimes(2))
    answer(true)
    await expect(second).resolves.toBe('again')
  })

  it.each([
    ['another status', new HttpError('Forbidden', 403)],
    ['a network error', new HttpError('Network')],
    ['a plain error with a 401 status', Object.assign(new Error('x'), { status: 401 })],
  ])('rethrows %s without prompting', async (_name, error) => {
    const reauthenticate = vi.fn().mockResolvedValue(true)
    unregister = setReauthenticate(reauthenticate)
    const call = vi.fn().mockRejectedValue(error)
    await expect(withSession(call)).rejects.toBe(error)
    expect(call).toHaveBeenCalledTimes(1)
    expect(reauthenticate).not.toHaveBeenCalled()
  })

  it('rethrows a 401 when no handler is registered', async () => {
    const error = unauthorized()
    await expect(withSession(() => Promise.reject(error))).rejects.toBe(error)
  })

  it('only unregisters its own handler', async () => {
    const first = vi.fn().mockResolvedValue(true)
    const second = vi.fn().mockResolvedValue(true)
    const unregisterFirst = setReauthenticate(first)
    unregister = setReauthenticate(second)
    unregisterFirst()
    const call = vi.fn().mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce('ok')
    await expect(withSession(call)).resolves.toBe('ok')
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()

    unregister()
    unregister = undefined
    const error = unauthorized()
    const unanswered = vi.fn().mockRejectedValueOnce(error).mockResolvedValueOnce('ok')
    await expect(withSession(unanswered)).rejects.toBe(error)
    expect(second).toHaveBeenCalledTimes(1)
  })
})
