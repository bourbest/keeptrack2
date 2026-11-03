import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'

// The server's settings, from environment variables (`node --env-file`), validated once at startup. Paths are resolved
// against the working directory.

const existingDirectory = z
  .string()
  .transform((path) => resolve(path))
  .refine((path) => existsSync(path) && statSync(path).isDirectory(), 'must be an existing directory')

/** The database: all initdb needs. */
const mongoVariables = {
  MONGO_URL: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  MONGO_DB: z.string().min(1),
}

const schema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5050),
    ...mongoVariables,
    JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
    /** Session length, fixed from the sign-in. */
    SESSION_HOURS: z.coerce.number().positive().default(24),
    /** Token age past which a request reads the account again. */
    RECHECK_MINUTES: z.coerce.number().positive().default(5),
    /** `Secure` cookie, HSTS, HTTP → HTTPS redirect. */
    HTTPS_ONLY: z.stringbool().default(false),
    /** Read `X-Forwarded-*` (TLS terminated upstream). */
    TRUST_PROXY: z.stringbool().default(false),
    /** Replaces the `/public` prefix of the stored file `uri`s. */
    UPLOAD_ROOT: existingDirectory,
    /** Vite build to serve; absent: API only. */
    STATIC_DIR: existingDirectory.optional(),
    MAX_UPLOAD_MB: z.coerce.number().positive().default(25),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  })
  // The server speaks HTTP only: without a proxy telling it the original protocol, every request would be redirected.
  .refine((env) => !env.HTTPS_ONLY || env.TRUST_PROXY, {
    message: 'HTTPS_ONLY needs TRUST_PROXY (TLS is terminated upstream)',
    path: ['HTTPS_ONLY'],
  })
  .transform((env) => ({
    port: env.PORT,
    mongoUrl: env.MONGO_URL,
    mongoDb: env.MONGO_DB,
    jwtSecret: env.JWT_SECRET,
    sessionHours: env.SESSION_HOURS,
    recheckMinutes: env.RECHECK_MINUTES,
    httpsOnly: env.HTTPS_ONLY,
    trustProxy: env.TRUST_PROXY,
    uploadRoot: env.UPLOAD_ROOT,
    staticDir: env.STATIC_DIR,
    maxUploadMb: env.MAX_UPLOAD_MB,
    logLevel: env.LOG_LEVEL,
  }))

export type Config = z.output<typeof schema>

/** Thrown when the environment is invalid: one line per variable. */
export class ConfigError extends Error {}

const mongoSchema = z.object(mongoVariables).transform((env) => ({ mongoUrl: env.MONGO_URL, mongoDb: env.MONGO_DB }))

export type MongoConfig = z.output<typeof mongoSchema>

type Env = Record<string, string | undefined>

/** An empty variable counts as unset. */
const parse = <T extends z.ZodType>(target: T, env: Env): z.output<T> => {
  const defined = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== ''))
  const result = target.safeParse(defined)
  if (result.success) return result.data
  const lines = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
  throw new ConfigError(`Invalid configuration:\n${lines.join('\n')}`)
}

/** Reads the server's configuration from `env`. Throws a `ConfigError` when invalid. */
export const loadConfig = (env: Env): Config => parse(schema, env)

/** Reads `MONGO_URL` and `MONGO_DB` only: initdb needs nothing else. Throws a `ConfigError` when invalid. */
export const loadMongoConfig = (env: Env): MongoConfig => parse(mongoSchema, env)
