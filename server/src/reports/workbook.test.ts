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
})
