import type { Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** The template list (`/form-templates`): search, active / archived view, archive and restore of the checked ones. */
export class PageModeles {
  readonly liste
  readonly lienCreer
  /** "N élément(s) sélectionné(s)", above the table while templates are checked. */
  readonly selection
  readonly boutonArchiver
  readonly boutonRestaurer
  /** In place of the table: no template, no archived template, or none starting with the search. */
  readonly etatVide

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal, { recherche: 'Rechercher par nom', vue: 'Modèles affichés' })
    this.lienCreer = principal.getByRole('link', { name: 'Nouveau modèle' })
    this.selection = principal.getByText(/^\d+ éléments? sélectionnés?$/)
    this.boutonArchiver = principal.getByRole('button', { name: 'Archiver', exact: true })
    this.boutonRestaurer = principal.getByRole('button', { name: 'Restaurer', exact: true })
    this.etatVide = principal.getByText(/^Aucun modèle/)
  }

  /** A template's row, by its name (the row's checkbox is named after it). */
  ligne(nom: string) {
    // `has` is relative to the row: a locator from the page.
    return this.liste.lignes.filter({
      has: this.page.getByRole('checkbox', { name: `Sélectionner ${nom}`, exact: true }),
    })
  }

  caseModele(nom: string) {
    return this.liste.caseACocher(`Sélectionner ${nom}`)
  }

  /** The "Système" chip of a system template's row. */
  puceSysteme(nom: string) {
    return this.ligne(nom).getByText('Système', { exact: true })
  }

  async ouvrir() {
    await this.page.goto('/form-templates')
  }

  /** By the row's link, its name. */
  async ouvrirModele(nom: string) {
    await this.liste.tableau.getByRole('link', { name: nom, exact: true }).click()
  }

  async cocher(...noms: string[]) {
    for (const nom of noms) await this.liste.cocher(`Sélectionner ${nom}`)
  }

  async archiver() {
    await this.boutonArchiver.click()
  }

  async restaurer() {
    await this.boutonRestaurer.click()
  }

  async creerModele() {
    await this.lienCreer.click()
  }
}
