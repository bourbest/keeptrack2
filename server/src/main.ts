// Starts the API server: `node --env-file=.env server/dist/main.js` (variables: see server/.env.example).
import { buildApp } from './app'
import { ConfigError, loadConfig } from './config'

const start = async () => {
  const config = loadConfig(process.env)
  const app = buildApp(config)
  const stop = async (signal: string) => {
    app.log.info({ signal }, 'stopping')
    await app.close()
    process.exit(0)
  }
  process.once('SIGINT', (signal) => void stop(signal))
  process.once('SIGTERM', (signal) => void stop(signal))
  await app.listen({ port: config.port, host: '0.0.0.0' })
}

start().catch((error: unknown) => {
  console.error(error instanceof ConfigError ? error.message : error)
  process.exit(1)
})
