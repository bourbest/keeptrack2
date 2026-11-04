import { readFile } from 'node:fs/promises'
import type { Download } from '@playwright/test'
import ExcelJS from 'exceljs'
import type { ModeApi } from './fixtures'

// Spreadsheets the app downloads (reports, client export): the mock answers a CSV, the server the old server's Excel
// file (doc/plan/step-12.md, [12.9]).

/** The extension of a downloaded spreadsheet. */
export const extensionTableur = (modeApi: ModeApi) => (modeApi === 'mock' ? 'csv' : 'xlsx')

export interface Tableur {
  /** The header row's cells. */
  entete: string[]
  /** Rows, header included. */
  nombreDeLignes: number
}

/** Reads a downloaded spreadsheet by its extension: CSV (`;`, CRLF) or the first sheet of an Excel file. */
export const lireTableur = async (telechargement: Download): Promise<Tableur> => {
  const chemin = await telechargement.path()
  if (telechargement.suggestedFilename().endsWith('.csv')) {
    // The mock writes a byte order mark (Excel then reads UTF-8).
    const lignes = (await readFile(chemin, 'utf8')).replace(/^﻿/, '').split('\r\n')
    return { entete: lignes[0].split(';'), nombreDeLignes: lignes.length }
  }
  const classeur = new ExcelJS.Workbook()
  await classeur.xlsx.readFile(chemin)
  const feuille = classeur.worksheets[0]
  const entete = (feuille.getRow(1).values as unknown[]).slice(1).map(String)
  return { entete, nombreDeLignes: feuille.actualRowCount }
}
