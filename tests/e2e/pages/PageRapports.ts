import type { Download, Page } from '@playwright/test'

/** The report page (`/reports`): template, period, drafts, and the file it downloads. */
export class PageRapports {
  readonly modele
  /** The template list, while open. */
  readonly listeModeles
  readonly optionsModeles
  /** The period's days: date fields, named by their label. */
  readonly du
  readonly au
  readonly caseExclureBrouillons
  readonly boutonGenerer

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    // Required fields carry "*" in their label: exact names. The list is named after the label, "*" included.
    this.modele = principal.getByRole('combobox', { name: 'Modèle de formulaire', exact: true })
    this.listeModeles = page.getByRole('listbox', { name: 'Modèle de formulaire *', exact: true })
    this.optionsModeles = this.listeModeles.getByRole('option')
    this.du = principal.getByRole('group', { name: 'Du', exact: true })
    this.au = principal.getByRole('group', { name: 'Au', exact: true })
    this.caseExclureBrouillons = principal.getByRole('checkbox', { name: 'Exclure les documents à compléter' })
    this.boutonGenerer = principal.getByRole('button', { name: 'Générer' })
  }

  optionModele(nom: string) {
    return this.listeModeles.getByRole('option', { name: nom, exact: true })
  }

  async ouvrir() {
    await this.page.goto('/reports')
  }

  async ouvrirListeModeles() {
    await this.modele.click()
  }

  async choisirModele(nom: string) {
    await this.ouvrirListeModeles()
    await this.optionModele(nom).click()
  }

  /** Days as `AAAA-MM-JJ`, typed over the current ones. */
  async saisirPeriode(du: string, au: string) {
    await this.saisirDate(this.du, du)
    await this.saisirDate(this.au, au)
  }

  async effacerPeriode() {
    for (const champ of [this.du, this.au]) {
      await champ.getByRole('spinbutton', { name: 'Année' }).click()
      await this.page.keyboard.press('ControlOrMeta+A')
      await this.page.keyboard.press('Backspace')
    }
  }

  async exclureLesBrouillons() {
    await this.caseExclureBrouillons.check()
  }

  /** Submits the form, valid or not. */
  async demanderLaGeneration() {
    await this.boutonGenerer.click()
  }

  /** Submits a valid form: the downloaded file. */
  async generer(): Promise<Download> {
    const telechargement = this.page.waitForEvent('download')
    await this.boutonGenerer.click()
    return telechargement
  }

  private async saisirDate(champ: typeof this.du, date: string) {
    await champ.getByRole('spinbutton', { name: 'Année' }).click()
    await this.page.keyboard.type(date.replaceAll('-', ''))
  }
}
