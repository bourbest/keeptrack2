import type { Page } from '@playwright/test'
import { PageDocumentsClient } from './PageDocumentsClient'
import { PageFichiersClient } from './PageFichiersClient'
import { PageNotesClient } from './PageNotesClient'

/**
 * A client file (`/clients/:id`): actions, summary with its links card, then the content tabs (`notes`, `documents`,
 * `fichiers`). The print view (`/clients/:id/print`) shares its back button and title.
 */
export class PageDossierClient {
  readonly notes
  readonly documents
  readonly fichiers
  readonly lienRetour
  /** "Suivre", "Suivi" once followed (`aria-pressed`). */
  readonly boutonSuivre
  readonly lienImprimer
  readonly lienModifier
  readonly boutonAjouterLien
  readonly aucunLien
  /** The search of the "Lier un autre dossier" dialog. */
  readonly dossierALier
  /** The print view's notes heading. */
  readonly titreNotesImpression

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.notes = new PageNotesClient(page)
    this.documents = new PageDocumentsClient(page)
    this.fichiers = new PageFichiersClient(page)
    this.lienRetour = principal.getByRole('link', { name: 'Retour' })
    this.boutonSuivre = principal.getByRole('button', { name: /^(Suivre|Suivi)$/ })
    this.lienImprimer = principal.getByRole('link', { name: 'Imprimer' })
    this.lienModifier = principal.getByRole('link', { name: 'Modifier', exact: true })
    this.boutonAjouterLien = principal.getByRole('button', { name: 'Ajouter', exact: true })
    this.aucunLien = principal.getByText('Aucun dossier lié.')
    this.dossierALier = page.getByRole('dialog').getByRole('combobox', { name: 'Dossier à lier' })
    this.titreNotesImpression = principal.getByRole('heading', { level: 2, name: 'Notes' })
  }

  /** A content tab, by its label; its name goes on with the count of unread notifications. */
  onglet(libelle: string) {
    return this.page.getByRole('tab', { name: new RegExp(`^${libelle}`) })
  }

  /** The print view's document cards, by their title: "<template> — <day>". */
  titresDocumentsImprimes(modele: string) {
    return this.page.getByRole('main').getByRole('heading', { level: 3, name: new RegExp(`^${modele} — `) })
  }

  /** The link to a linked file, by its full name. */
  lienDossierLie(nomComplet: string) {
    return this.page.getByRole('main').getByRole('link', { name: nomComplet, exact: true })
  }

  /** A search result of the link dialog: its name starts with the full name, then the details or why it is disabled. */
  optionDossierALier(nomComplet: string) {
    return this.page.getByRole('option', { name: new RegExp(`^${nomComplet}`) })
  }

  async ouvrir(id: string) {
    await this.page.goto(`/clients/${id}`)
  }

  async retourner() {
    await this.lienRetour.click()
  }

  async basculerSuivi() {
    await this.boutonSuivre.click()
  }

  async imprimer() {
    await this.lienImprimer.click()
  }

  async modifier() {
    await this.lienModifier.click()
  }

  async allerAOnglet(libelle: string) {
    await this.onglet(libelle).click()
  }

  async ajouterLien() {
    await this.boutonAjouterLien.click()
  }

  async rechercherDossierALier(texte: string) {
    await this.dossierALier.fill(texte)
  }

  async choisirDossierALier(nomComplet: string) {
    await this.optionDossierALier(nomComplet).click()
  }

  async ouvrirDossierLie(nomComplet: string) {
    await this.lienDossierLie(nomComplet).click()
  }

  async retirerLien(nomComplet: string) {
    await this.page.getByRole('button', { name: `Retirer le lien avec ${nomComplet}` }).click()
  }
}
