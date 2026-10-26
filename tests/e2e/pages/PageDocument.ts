import type { Page } from '@playwright/test'

/** A document's page (`/documents/:id`) in edition: the template's form with its status and actions. */
export class PageDocument {
  readonly statut
  readonly boutonEnregistrer
  readonly boutonAnnuler

  constructor(page: Page) {
    const principal = page.getByRole('main')
    this.statut = principal.getByRole('group', { name: 'Statut' })
    this.boutonEnregistrer = principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAnnuler = principal.getByRole('button', { name: 'Annuler' })
  }

  async choisirStatut(statut: string) {
    await this.statut.getByRole('button', { name: statut }).click()
  }

  async enregistrer() {
    await this.boutonEnregistrer.click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }
}
