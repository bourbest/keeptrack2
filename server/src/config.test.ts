import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ConfigError, loadConfig, loadMongoConfig } from './config'

const required = {
  MONGO_URL: 'mongodb://localhost:27017',
  MONGO_DB: 'keeptrack',
  JWT_SECRET: 'a'.repeat(32),
  UPLOAD_ROOT: tmpdir(),
}

describe('loadConfig', () => {
  it('applies the defaults', () => {
    expect(loadConfig(required)).toEqual({
      port: 5050,
      mongoUrl: 'mongodb://localhost:27017',
      mongoDb: 'keeptrack',
      jwtSecret: 'a'.repeat(32),
      sessionHours: 24,
      recheckMinutes: 5,
      httpsOnly: false,
      trustProxy: 0,
      signInRateLimit: 10,
      uploadRoot: tmpdir(),
      staticDir: undefined,
      maxUploadMb: 25,
      logLevel: 'info',
    })
  })

  it('parses numbers and flags', () => {
    const config = loadConfig({
      ...required,
      PORT: '8080',
      SESSION_HOURS: '12',
      HTTPS_ONLY: 'true',
      TRUST_PROXY: '2',
      SIGN_IN_RATE_LIMIT: '0',
      MAX_UPLOAD_MB: '10',
      LOG_LEVEL: 'debug',
      STATIC_DIR: tmpdir(),
    })
    expect(config).toMatchObject({
      port: 8080,
      sessionHours: 12,
      httpsOnly: true,
      trustProxy: 2,
      signInRateLimit: 0,
      maxUploadMb: 10,
      logLevel: 'debug',
      staticDir: tmpdir(),
    })
  })

  it('treats an empty variable as unset', () => {
    expect(loadConfig({ ...required, PORT: '', STATIC_DIR: '' })).toMatchObject({ port: 5050, staticDir: undefined })
  })

  it('treats an undefined variable as unset', () => {
    expect(loadConfig({ ...required, PORT: undefined })).toMatchObject({ port: 5050 })
    expect(() => loadConfig({ ...required, JWT_SECRET: undefined })).toThrow('  JWT_SECRET: ')
  })

  it('lists every invalid variable', () => {
    const load = () => loadConfig({ PORT: 'abc', JWT_SECRET: 'short', HTTPS_ONLY: 'maybe' })
    expect(load).toThrow(ConfigError)
    expect(load).toThrow(/PORT[\s\S]*MONGO_URL[\s\S]*MONGO_DB[\s\S]*JWT_SECRET[\s\S]*HTTPS_ONLY[\s\S]*UPLOAD_ROOT/)
  })

  it('says what each invalid variable needs, one line each', () => {
    const load = () =>
      loadConfig({
        ...required,
        MONGO_URL: 'http://localhost:27017',
        JWT_SECRET: 'short',
        UPLOAD_ROOT: join(tmpdir(), 'no-such-dir-kt'),
      })
    expect(load).toThrow(
      [
        'Invalid configuration:',
        '  MONGO_URL: must start with mongodb:// or mongodb+srv://',
        '  JWT_SECRET: must be at least 32 characters',
        '  UPLOAD_ROOT: must be an existing directory',
      ].join('\n'),
    )
  })

  it('refuses a MONGO_URL that merely contains a mongodb:// prefix', () => {
    expect(() => loadConfig({ ...required, MONGO_URL: 'xmongodb://localhost:27017' })).toThrow(/MONGO_URL/)
    expect(loadConfig({ ...required, MONGO_URL: 'mongodb+srv://cluster.example.net' }).mongoUrl).toBe(
      'mongodb+srv://cluster.example.net',
    )
  })

  it('accepts each log level and refuses the others', () => {
    for (const level of ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      expect(loadConfig({ ...required, LOG_LEVEL: level }).logLevel).toBe(level)
    expect(() => loadConfig({ ...required, LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/)
  })

  it('refuses a missing directory', () => {
    expect(() => loadConfig({ ...required, UPLOAD_ROOT: join(tmpdir(), 'no-such-dir-kt') })).toThrow(/UPLOAD_ROOT/)
  })

  it('refuses HTTPS_ONLY without a trusted proxy', () => {
    expect(() => loadConfig({ ...required, HTTPS_ONLY: 'true' })).toThrow(/HTTPS_ONLY needs TRUST_PROXY >= 1/)
    expect(() => loadConfig({ ...required, HTTPS_ONLY: 'true', TRUST_PROXY: '0' })).toThrow(
      'Invalid configuration:\n  HTTPS_ONLY: HTTPS_ONLY needs TRUST_PROXY >= 1 (TLS is terminated upstream)',
    )
    expect(loadConfig({ ...required, HTTPS_ONLY: 'true', TRUST_PROXY: '1' })).toMatchObject({
      httpsOnly: true,
      trustProxy: 1,
    })
  })

  it('takes TRUST_PROXY as a number of proxies, not a flag', () => {
    expect(() => loadConfig({ ...required, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/)
    expect(() => loadConfig({ ...required, TRUST_PROXY: '-1' })).toThrow(/TRUST_PROXY/)
    expect(() => loadConfig({ ...required, SIGN_IN_RATE_LIMIT: '-1' })).toThrow(/SIGN_IN_RATE_LIMIT/)
    expect(() => loadConfig({ ...required, SIGN_IN_RATE_LIMIT: '1.5' })).toThrow(/SIGN_IN_RATE_LIMIT/)
  })
})

describe('loadMongoConfig', () => {
  it('needs the database variables only', () => {
    expect(loadMongoConfig({ MONGO_URL: 'mongodb://localhost:27017', MONGO_DB: 'keeptrack' })).toEqual({
      mongoUrl: 'mongodb://localhost:27017',
      mongoDb: 'keeptrack',
    })
  })

  it('lists every invalid variable', () => {
    expect(() => loadMongoConfig({ MONGO_URL: 'http://x', MONGO_DB: '' })).toThrow(/MONGO_URL[\s\S]*MONGO_DB/)
  })
})
