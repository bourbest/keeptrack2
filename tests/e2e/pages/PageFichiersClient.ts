import type { Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** A file picked from the computer, built in memory. */
export interface FichierAEnvoyer {
  name: string
  mimeType: string
  buffer: Buffer
}

/**
 * A client file's files tab. Its "Ajouter des fichiers" and "Modifier les fichiers" dialogs are `FormContainer`s:
 * `PageDialogueFormulaire`.
 */
export class PageFichiersClient {
  readonly liste
  readonly boutonAjouter
  readonly boutonSupprimer

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal)
    this.boutonAjouter = principal.getByRole('button', { name: 'Ajouter des fichiers' })
    this.boutonSupprimer = principal.getByRole('button', { name: 'Supprimer', exact: true })
  }

  /** A file's row, by its name. */
  ligne(nom: string) {
    return this.liste.ligne(nom)
  }

  /** Picks the files in the browser's file chooser; the dialog that names and dates them opens. */
  async ajouterFichiers(fichiers: FichierAEnvoyer[]) {
    const selecteur = this.page.waitForEvent('filechooser')
    await this.boutonAjouter.click()
    await (await selecteur).setFiles(fichiers)
  }

  async modifierFichier(nom: string) {
    await this.ligne(nom).getByRole('button', { name: 'Modifier' }).click()
  }

  async cocher(nom: string) {
    await this.liste.cocher(`Sélectionner ${nom}`)
  }

  async supprimer() {
    await this.boutonSupprimer.click()
  }
}
