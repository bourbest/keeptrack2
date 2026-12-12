import type { Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** A client file's documents tab (notes aside), and the dialog that picks the template of a new one. */
export class PageDocumentsClient {
  readonly liste
  readonly boutonNouveauDocument
  readonly boutonSupprimer
  readonly aucunDocument
  readonly dialogueNouveauDocument
  readonly modele

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal)
    this.boutonNouveauDocument = principal.getByRole('button', { name: 'Nouveau document' })
    this.boutonSupprimer = principal.getByRole('button', { name: 'Supprimer', exact: true })
    this.aucunDocument = principal.getByText('Aucun document.')
    this.dialogueNouveauDocument = page.getByRole('dialog', { name: 'Nouveau document' })
    this.modele = this.dialogueNouveauDocument.getByRole('combobox', { name: 'Modèle' })
  }

  /** A template offered by the new document's dialog. */
  optionModele(modele: string) {
    return this.page.getByRole('option', { name: modele, exact: true })
  }

  /** "Nouveau" / "Modifié": the unread notification badges of the listed documents; a click marks one as read. */
  badges(libelle: string) {
    return this.liste.lignes.getByRole('button', { name: libelle, exact: true })
  }

  /** The dialog opens with its templates listed. */
  async ouvrirChoixDuModele() {
    await this.boutonNouveauDocument.click()
  }

  async creerDocument(modele: string) {
    await this.ouvrirChoixDuModele()
    await this.optionModele(modele).click()
  }

  /** By its template's name, which links to it. */
  async ouvrirDocument(modele: string) {
    await this.liste.lignes.getByRole('link', { name: modele, exact: true }).click()
  }

  /** A document's checkbox is named after its template. */
  async cocher(modele: string) {
    await this.liste.cocher(`Sélectionner ${modele}`)
  }

  async supprimer() {
    await this.boutonSupprimer.click()
  }
}
