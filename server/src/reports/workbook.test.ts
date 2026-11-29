import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { sendWorkbook } from './workbook'

describe('sendWorkbook', () => {
  it('closes the cursor when a row fails to write', async () => {
    const cursor = { closed: false, read: 0 }
    const rows = (async function* () {
      try {
        for (; cursor.read < 1000; cursor.read++) {
          // A real cursor reads its batches asynchronously.
          await Promise.resolve()
          yield cursor.read
        }
      } finally {
        cursor.closed = true
      }
    })()
    const app = Fastify({ logger: false })
    app.get('/', (_request, reply) =>
      sendWorkbook(reply, {
        filename: 'x.xlsx',
        sheetName: 'x',
        columns: [
          {
            header: 'n',
            value: (row: number) => {
              if (row === 2) throw new Error('unexpected value')
              return row
            },
          },
        ],
        rows,
      }),
    )
    try {
      // Before or after the answer has started: a 500, or a body that never ends.
      const response = await app.inject({ method: 'GET', url: '/' }).catch(() => null)
      if (response) expect(response.statusCode).toBe(500)
      await vi.waitFor(() => expect(cursor.closed).toBe(true))
      expect(cursor.read).toBe(2)
    } finally {
      await app.close()
    }
  })
  it('sends the rows of an iterator that has no return', async () => {
    const values = [1, 2]
    const rows: AsyncIterable<number> = {
      [Symbol.asyncIterator]: () => ({
        next: () => Promise.resolve({ done: values.length === 0, value: values.shift()! }),
      }),
    }
    const app = Fastify({ logger: false })
    app.get('/', (_request, reply) =>
      sendWorkbook(reply, {
        filename: 'x.xlsx',
        sheetName: 'x',
        columns: [{ header: 'n', value: (row: number) => row }],
        rows,
      }),
    )
    try {
      const response = await app.inject({ method: 'GET', url: '/' })
      expect(response.statusCode).toBe(200)
      expect(response.rawPayload.subarray(0, 2).toString()).toBe('PK')
    } finally {
      await app.close()
    }
  })
  it('stops reading and closes the cursor when the client goes away', async () => {
    const cursor = { closed: false, read: 0 }
    const rows = (async function* () {
      try {
        for (; cursor.read < 20_000; cursor.read++) {
          await new Promise((resolve) => setImmediate(resolve))
          yield cursor.read
        }
      } finally {
        cursor.closed = true
      }
    })()
    const app = Fastify({ logger: false })
    app.get('/', (_request, reply) =>
      sendWorkbook(reply, {
        filename: 'x.xlsx',
        sheetName: 'x',
        columns: [{ header: 'n', value: (row: number) => row }],
        rows,
      }),
    )
    try {
      const address = await app.listen({ host: '127.0.0.1', port: 0 })
      const controller = new AbortController()
      const response = await fetch(address, { signal: controller.signal })
      await response.body?.getReader().read()
      controller.abort()
      await vi.waitFor(() => expect(cursor.closed).toBe(true))
      expect(cursor.read).toBeLessThan(20_000)
    } finally {
      await app.close()
    }
  })
})
