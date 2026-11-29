import type { FastifyReply, FastifyRequest } from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { errorHandler } from './errors'

/** What the handler answers for an error that did not come through a route (`validation` set by hand). */
const answer = (error: unknown) => {
  const send = vi.fn()
  const status = vi.fn((_code: number) => ({ send }))
  const reply = { status } as unknown as FastifyReply
  const request = { log: { info: vi.fn(), error: vi.fn() } } as unknown as FastifyRequest
  errorHandler(error, request, reply)
  return { status: status.mock.calls[0]?.[0], body: send.mock.calls[0]?.[0] as unknown, request }
}

const validationError = (validationContext?: string) =>
  Object.assign(new Error('invalid'), {
    validation: [
      {
        [Symbol.for('ZodFastifySchemaValidationError')]: true,
        instancePath: '/name',
        keyword: 'invalid_type',
        message: 'Required',
        params: {},
        schemaPath: '#',
      },
    ],
    validationContext,
  })

describe('errorHandler', () => {
  it('a validation error without a context is a body one', () => {
    expect(answer(validationError())).toMatchObject({
      status: 400,
      body: { message: 'Given entity does not respect Schema', errors: { name: 'invalid_type' } },
    })
  })

  it('a validation error of a context without a message of its own', () => {
    expect(answer(validationError('headers'))).toMatchObject({
      status: 400,
      body: { message: 'Invalid request', errors: { name: 'invalid_type' } },
    })
  })

  it('answers anything else with a bare 500 and logs the error', () => {
    const error = new Error('secret detail')
    const { status, body, request } = answer(error)
    expect({ status, body }).toEqual({ status: 500, body: { message: 'Internal server error' } })
    expect(request.log.error).toHaveBeenCalledWith({ err: error }, expect.any(String))
  })
})
