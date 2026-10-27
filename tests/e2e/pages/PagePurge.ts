import type { Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** The purge (`/purge`): the client files untouched for 7 years, and their permanent deletion. */
export class PagePurge {
  readonly liste
  readonly boutonSupprimer
  /** "N dossier(s) de plus de 7 ans à supprimer", above the table. */
  readonly compte
  /** In place of the table once nothing is left to purge. */
  readonly etatVide

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal)
    this.boutonSupprimer = principal.getByRole('button', { name: 'Supprimer définitivement' })
    this.compte = principal.getByText(/^\d+ dossiers? de plus de 7 ans à supprimer$/)
    this.etatVide = principal.getByText('Aucun dossier de plus de 7 ans à supprimer.')
  }

  /** A candidate's row, by its full name (the row is named after its cells). */
  ligne(nomComplet: string) {
    return this.liste.tableau.getByRole('row', { name: new RegExp(`^${nomComplet} `) })
  }

  async ouvrir() {
    await this.page.goto('/purge')
  }

  /** Opens the confirmation dialog. */
  async supprimerDefinitivement() {
    await this.boutonSupprimer.click()
  }

  async ouvrirDossier(nomComplet: string) {
    // The first and last names link to the same file.
    await this.ligne(nomComplet).getByRole('link').first().click()
  }
}
