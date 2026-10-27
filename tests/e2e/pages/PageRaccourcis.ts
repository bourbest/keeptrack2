import type { Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** The quick entry shortcut list (`/form-shortcuts`): server order, deletion of the checked ones. */
export class PageRaccourcis {
  readonly liste
  readonly lienCreer
  readonly caseToutSelectionner
  readonly boutonSupprimer
  /** In place of the table when no shortcut is left. */
  readonly etatVide

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal)
    this.lienCreer = principal.getByRole('link', { name: 'Nouveau raccourci' })
    this.caseToutSelectionner = this.liste.caseACocher('Sélectionner tous les raccourcis')
    this.boutonSupprimer = principal.getByRole('button', { name: 'Supprimer', exact: true })
    this.etatVide = principal.getByText('Aucun raccourci.')
  }

  /** A shortcut's row, by its French label (the row's checkbox is named after it). */
  ligne(libelle: string) {
    return this.liste.lignes.filter({
      has: this.page.getByRole('checkbox', { name: `Sélectionner ${libelle}`, exact: true }),
    })
  }

  async ouvrir() {
    await this.page.goto('/form-shortcuts')
  }

  /** By the row's French label link. */
  async ouvrirRaccourci(libelle: string) {
    await this.liste.tableau.getByRole('link', { name: libelle, exact: true }).click()
  }

  async creerRaccourci() {
    await this.lienCreer.click()
  }

  async cocher(...libelles: string[]) {
    for (const libelle of libelles) await this.liste.cocher(`Sélectionner ${libelle}`)
  }

  async toutSelectionner() {
    await this.caseToutSelectionner.check()
  }

  async supprimer() {
    await this.boutonSupprimer.click()
  }
}
