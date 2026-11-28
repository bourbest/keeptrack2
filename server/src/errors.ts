import { ValidationError } from '@keeptrack/shared/document-validation'
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod'
import { MongoServerError } from 'mongodb'

/** The only error body the API answers: never a `stack`. */
export interface ErrorBody {
  message: string
  /** Stable key for a refusal the frontend translates (`invalidCredentials`, `duplicateKey`…). */
  code?: string
  /** Errors by path (`{ 'values.c5': 'required' }`). */
  errors?: Record<string, unknown>
}

/** A refusal thrown by a handler, answered with its status and body. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: Omit<ErrorBody, 'message'> = {},
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

// Same messages as the mock.
export const badRequest = (message: string, details?: Omit<ErrorBody, 'message'>) =>
  new HttpError(400, message, details)
export const forbidden = () => new HttpError(403, 'Access denied')
export const notFound = () => new HttpError(404, 'entity not found')

const DUPLICATE_KEY = 11000

const VALIDATION_MESSAGES: Record<string, string> = {
  body: 'Given entity does not respect Schema',
  querystring: 'Invalid filters parameters',
  headers: 'Invalid headers',
}

/** Duplicate key on a unique index (`MongoServerError` 11000). */
export const isDuplicateKey = (error: unknown) => error instanceof MongoServerError && error.code === DUPLICATE_KEY

const toBody = (error: unknown): { status: number; body: ErrorBody } | null => {
  if (error instanceof HttpError) return { status: error.status, body: { message: error.message, ...error.details } }
  if (error instanceof ValidationError) return { status: 400, body: { message: error.message, errors: error.errors } }
  if (hasZodFastifySchemaValidationErrors(error)) {
    const context = (error as FastifyError).validationContext ?? 'body'
    // A path parameter is an id (`zObjectId`): a malformed one names nothing, as the mock answers.
    if (context === 'params') {
      const { status, message } = notFound()
      return { status, body: { message } }
    }
    // The zod issue code (`invalid_type`…), but a refinement's message (`required`, `date`…): its code is `custom`.
    const errors = Object.fromEntries(
      error.validation.map((issue) => [
        issue.instancePath.slice(1).replaceAll('/', '.'),
        issue.keyword === 'custom' ? issue.message : issue.keyword,
      ]),
    )
    return { status: 400, body: { message: VALIDATION_MESSAGES[context] ?? 'Invalid request', errors } }
  }
  if (isDuplicateKey(error)) {
    return { status: 400, body: { message: 'Duplicate key', code: 'duplicateKey' } }
  }
  // Fastify's own refusals (invalid JSON, body too large, unsupported media type…).
  const { statusCode, message } = error as Partial<FastifyError>
  if (statusCode && statusCode >= 400 && statusCode < 500 && message) return { status: statusCode, body: { message } }
  return null
}

/** The app's only error handler: a known refusal keeps its status, anything else is a 500 without details. */
export const errorHandler = (error: unknown, request: FastifyRequest, reply: FastifyReply) => {
  const known = toBody(error)
  if (known) {
    request.log.info({ status: known.status, body: known.body }, 'request refused')
    return reply.status(known.status).send(known.body)
  }
  request.log.error({ err: error }, 'request failed')
  return reply.status(500).send({ message: 'Internal server error' } satisfies ErrorBody)
}

/** An unknown route (or a missing file outside the SPA fallback): a JSON 404. */
export const routeNotFound = (reply: FastifyReply) =>
  reply.status(404).send({ message: 'Not found' } satisfies ErrorBody)
