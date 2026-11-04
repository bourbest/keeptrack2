import { PassThrough } from 'node:stream'
import ExcelJS from 'exceljs'
import type { FastifyReply } from 'fastify'
import { attachment } from '../content-disposition'
import type { Column } from './columns'

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const SHEET_NAME_LENGTH = 31

/**
 * A worksheet name Excel opens (exceljs' streaming writer checks nothing): without `\ / ? * : [ ]`, no leading or
 * trailing apostrophe, 31 characters at most; `fallback` when nothing is left. The old report used the template's name
 * as is: a `/` in it made a file Excel had to repair.
 */
export const sheetName = (name: string, fallback: string) => {
  const cleaned = name
    .replaceAll(/[\\/?*:[\]]/g, ' ')
    .trim()
    .slice(0, SHEET_NAME_LENGTH)
    .replaceAll(/^'+|'+$/g, '')
    .trim()
  return cleaned || fallback
}

interface Workbook<Row> {
  /** The download's name (`Content-Disposition`). */
  filename: string
  sheetName: string
  columns: readonly Column<Row>[]
  /** Read as the file is written: a Mongo cursor. */
  rows: AsyncIterable<Row>
}

/**
 * Streams a one-sheet xlsx file (exceljs' `WorkbookWriter`): the headers, then a row per item of `rows` as they come.
 * The route checks everything (parameters, rights, templates) before; the first row is read before the answer starts,
 * so a query that fails answers 500 (the error handler), without a file. Past that, the file has started (the zip is
 * written as soon as the sheet opens): a failure of `rows` (a cursor error) closes the connection without the end of
 * the body, which the client sees as a failed download, never a truncated file sent as complete. A client that goes
 * away stops the reading (the cursor is closed).
 */
export const sendWorkbook = async <Row>(reply: FastifyReply, { filename, sheetName, columns, rows }: Workbook<Row>) => {
  const iterator = rows[Symbol.asyncIterator]()
  const first = await iterator.next()

  const body = new PassThrough()
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: body })
  const write = async () => {
    const sheet = workbook.addWorksheet(sheetName)
    sheet.addRow(columns.map((column) => column.header)).commit()
    try {
      for (let next = first; !next.done; next = await iterator.next()) {
        // Closed by Fastify when the client went away.
        if (body.destroyed) return
        sheet.addRow(columns.map((column) => column.value(next.value))).commit()
      }
    } finally {
      // The cursor is closed whatever ends the loop: the last row, a client gone, a row that fails to write.
      await iterator.return?.()
    }
    sheet.commit()
    await workbook.commit()
  }
  write().catch((error: unknown) => {
    body.destroy(error instanceof Error ? error : new Error(String(error)))
  })

  return (
    reply
      .header('Content-Type', XLSX_TYPE)
      .header('Content-Disposition', attachment(filename))
      // Personal data: kept out of shared and browser caches.
      .header('Cache-Control', 'private, no-store')
      .send(body)
  )
}
