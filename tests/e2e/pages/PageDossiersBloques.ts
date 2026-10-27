import type { Page } from '@playwright/test'
import { PageDialogueFormulaire } from './PageDialogueFormulaire'
import { PageListe } from './PageListe'

/** An account's blocked client files (`/accounts/:id/blocked-files`): block one through a dialog, unblock the checked. */
export class PageDossiersBloques {
  readonly liste
  readonly lienRetour
  readonly boutonBloquer
  /** "N élément(s) sélectionné(s)", above the table while files are checked. */
  readonly selection
  readonly boutonDebloquer
  readonly etatVide
  /** The block dialog's client search. */
  readonly dossierABloquer
  private readonly dialogue

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal)
    this.lienRetour = principal.getByRole('link', { name: 'Retour' })
    this.boutonBloquer = principal.getByRole('button', { name: 'Bloquer un dossier' })
    this.selection = principal.getByText(/^\d+ éléments? sélectionnés?$/)
    this.boutonDebloquer = principal.getByRole('button', { name: 'Débloquer' })
    this.etatVide = principal.getByText('Aucun dossier bloqué pour ce compte.')
    this.dialogue = new PageDialogueFormulaire(page)
    this.dossierABloquer = this.dialogue.dialogue.getByRole('combobox', { name: 'Dossier' })
  }

  /** The account's full name, under the title. */
  compte(nomComplet: string) {
    return this.page.getByRole('main').getByText(nomComplet, { exact: true })
  }

  /** A blocked file's row, by its full name (the row's checkbox is named after it). */
  ligne(nomComplet: string) {
    return this.liste.lignes.filter({
      has: this.page.getByRole('checkbox', { name: `Sélectionner ${nomComplet}`, exact: true }),
    })
  }

  /** A search result: its name starts with the full name, then the details or why it is disabled. */
  optionDossier(nomComplet: string) {
    return this.page.getByRole('option', { name: new RegExp(`^${nomComplet}`) })
  }

  async ouvrir(idCompte: string) {
    await this.page.goto(`/accounts/${idCompte}/blocked-files`)
  }

  async retourner() {
    await this.lienRetour.click()
  }

  async ouvrirBlocage() {
    await this.boutonBloquer.click()
  }

  async rechercherDossier(texte: string) {
    await this.dossierABloquer.fill(texte)
  }

  /** Opens the dialog, picks the file found by `recherche` and submits. */
  async bloquer(recherche: string, nomComplet: string) {
    await this.ouvrirBlocage()
    await this.rechercherDossier(recherche)
    await this.optionDossier(nomComplet).click()
    await this.dialogue.soumettre('Bloquer un dossier')
  }

  async cocher(...nomsComplets: string[]) {
    for (const nom of nomsComplets) await this.liste.cocher(`Sélectionner ${nom}`)
  }

  async debloquer() {
    await this.boutonDebloquer.click()
  }
}
