import type { Download } from '@playwright/test'
import ExcelJS from 'exceljs'

// Spreadsheets the app downloads (reports, client export): the old server's Excel file (doc/plan/step-12.md, [12.9]).

export interface Tableur {
  /** The header row's cells. */
  entete: string[]
  /** Rows, header included. */
  nombreDeLignes: number
}

/** Reads the first sheet of a downloaded Excel file. */
export const lireTableur = async (telechargement: Download): Promise<Tableur> => {
  const classeur = new ExcelJS.Workbook()
  await classeur.xlsx.readFile(await telechargement.path())
  const feuille = classeur.worksheets[0]
  const entete = (feuille.getRow(1).values as unknown[]).slice(1).map(String)
  return { entete, nombreDeLignes: feuille.actualRowCount }
}
