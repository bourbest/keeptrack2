import type { Locator, Page } from '@playwright/test'

/**
 * The fields the form engine (`TemplateForm`) generates from a template, found by their exact label inside `racine`:
 * the same locators serve every template, wherever the form is shown (document, quick entry, preview, test bench).
 */
export class PageChampsModele {
  constructor(
    private readonly page: Page,
    private readonly racine: Locator,
  ) {}

  /** A text field: short text, text area, rich text, address part or table cell ("<ligne> — <colonne>"). */
  champ(libelle: string) {
    return this.racine.getByRole('textbox', { name: libelle, exact: true })
  }

  /** A drop-down list. */
  liste(libelle: string) {
    return this.racine.getByRole('combobox', { name: libelle, exact: true })
  }

  /** A field made of several controls, named by its label: radio buttons, checkboxes, address, date. */
  groupe(libelle: string) {
    return this.racine.getByRole('group', { name: libelle, exact: true })
  }

  /** A single checkbox field, or one option of a checkbox list. */
  caseACocher(libelle: string) {
    return this.racine.getByRole('checkbox', { name: libelle, exact: true })
  }

  /** A radio button of the `groupe` field. */
  boutonRadio(groupe: string, option: string) {
    return this.groupe(groupe).getByRole('radio', { name: option, exact: true })
  }

  /** An option of the open drop-down list (in a popover, outside `racine`). */
  option(libelle: string) {
    return this.page.getByRole('option', { name: libelle, exact: true })
  }

  async remplir(libelle: string, valeur: string) {
    await this.champ(libelle).fill(valeur)
  }

  /** Types `texte` at the end of a text field, its content kept (a rich text's formatting included). */
  async ajouterALaFin(libelle: string, texte: string) {
    await this.champ(libelle).focus()
    await this.page.keyboard.press('Control+End')
    await this.page.keyboard.type(texte)
  }

  async choisirDansListe(libelle: string, option: string) {
    await this.liste(libelle).click()
    await this.option(option).click()
  }

  async choisirOption(groupe: string, option: string) {
    await this.boutonRadio(groupe, option).check()
  }

  async cocher(libelle: string) {
    await this.caseACocher(libelle).check()
  }

  /** `date`: "AAAA-MM-JJ", typed section by section. */
  async saisirDate(libelle: string, date: string) {
    await this.groupe(libelle).getByRole('spinbutton', { name: 'Année' }).click()
    await this.page.keyboard.type(date.replaceAll('-', ''))
  }

  /** Leaves the date incomplete: `partie` ("Année", "Mois" or "Jour") emptied, the others kept. */
  async viderPartieDeDate(libelle: string, partie: string) {
    await this.groupe(libelle).getByRole('spinbutton', { name: partie }).click()
    await this.page.keyboard.press('Backspace')
  }

  async effacerDate(libelle: string) {
    await this.groupe(libelle).getByRole('spinbutton', { name: 'Année' }).click()
    await this.page.keyboard.press('ControlOrMeta+A')
    await this.page.keyboard.press('Backspace')
  }
}
