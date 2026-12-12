import type { Page } from '@playwright/test'

/** The shortcut form (`/form-shortcuts/new`, `/form-shortcuts/:id`): target template and labels. */
export class PageFormulaireRaccourci {
  readonly modele
  /** The template list, while open. */
  readonly listeModeles
  readonly optionsModeles
  readonly libelleFrancais
  readonly libelleAnglais
  readonly boutonEnregistrer
  readonly boutonAnnuler

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    // Required fields carry "*" in their label: exact names. The list is named after the label, "*" included.
    this.modele = principal.getByRole('combobox', { name: 'Modèle de formulaire', exact: true })
    this.listeModeles = page.getByRole('listbox', { name: 'Modèle de formulaire *', exact: true })
    this.optionsModeles = this.listeModeles.getByRole('option')
    this.libelleFrancais = principal.getByRole('textbox', { name: 'Libellé français', exact: true })
    this.libelleAnglais = principal.getByRole('textbox', { name: 'Libellé anglais', exact: true })
    this.boutonEnregistrer = principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAnnuler = principal.getByRole('button', { name: 'Annuler' })
  }

  optionModele(nom: string) {
    return this.listeModeles.getByRole('option', { name: nom, exact: true })
  }

  async ouvrir(id: string) {
    await this.page.goto(`/form-shortcuts/${id}`)
  }

  async ouvrirListeModeles() {
    await this.modele.click()
  }

  async choisirModele(nom: string) {
    await this.ouvrirListeModeles()
    await this.optionModele(nom).click()
  }

  async remplir(modele: string, francais: string, anglais: string) {
    await this.choisirModele(modele)
    await this.libelleFrancais.fill(francais)
    await this.libelleAnglais.fill(anglais)
  }

  async enregistrer() {
    await this.boutonEnregistrer.click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }
}
