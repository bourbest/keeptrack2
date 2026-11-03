import type { TestProject } from 'vitest/node'
import { startMongod } from './mongod'

declare module 'vitest' {
  interface ProvidedContext {
    /** The run's `mongod` (see `setupTestDb`). */
    mongoUri: string
  }
}

export default async function setup(project: TestProject) {
  const mongod = await startMongod()
  project.provide('mongoUri', mongod.getUri())
  return async () => {
    await mongod.stop()
  }
}
