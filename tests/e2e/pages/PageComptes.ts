import type { Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** The account list (`/accounts`): search, active / archived view, archive and restore of the checked accounts. */
export class PageComptes {
  readonly liste
  readonly lienCreer
  /** "N élément(s) sélectionné(s)", above the table while accounts are checked. */
  readonly selection
  readonly boutonArchiver
  readonly boutonRestaurer
  /** In place of the table: no account, no archived account, or no account starting with the search. */
  readonly etatVide

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal, { recherche: 'Rechercher par prénom nom', vue: 'Comptes affichés' })
    this.lienCreer = principal.getByRole('link', { name: 'Nouveau compte' })
    this.selection = principal.getByText(/^\d+ éléments? sélectionnés?$/)
    this.boutonArchiver = principal.getByRole('button', { name: 'Archiver', exact: true })
    this.boutonRestaurer = principal.getByRole('button', { name: 'Restaurer', exact: true })
    this.etatVide = principal.getByText(/^Aucun compte/)
  }

  /** An account's row, by its full name (the row's checkbox is named after it). */
  ligne(nomComplet: string) {
    // `has` is relative to the row: a locator from the page.
    return this.liste.lignes.filter({
      has: this.page.getByRole('checkbox', { name: `Sélectionner ${nomComplet}`, exact: true }),
    })
  }

  caseCompte(nomComplet: string) {
    return this.liste.caseACocher(`Sélectionner ${nomComplet}`)
  }

  async ouvrir() {
    await this.page.goto('/accounts')
  }

  /** By its username, the row's link. */
  async ouvrirCompte(codeUtilisateur: string) {
    await this.liste.tableau.getByRole('link', { name: codeUtilisateur, exact: true }).click()
  }

  async ouvrirDossiersBloques(nomComplet: string) {
    await this.liste.tableau.getByRole('link', { name: `Dossiers bloqués de ${nomComplet}` }).click()
  }

  async cocher(...nomsComplets: string[]) {
    for (const nom of nomsComplets) await this.liste.cocher(`Sélectionner ${nom}`)
  }

  async archiver() {
    await this.boutonArchiver.click()
  }

  async restaurer() {
    await this.boutonRestaurer.click()
  }

  async creerCompte() {
    await this.lienCreer.click()
  }
}
