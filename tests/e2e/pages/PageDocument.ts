import type { Page } from '@playwright/test'

/**
 * A document's page: new (`/clients/:id/documents/new/:formId`), existing (`/documents/:id`, read-only when the user may
 * not change it) or quick entry (`/fill-form/:formId`). The template's fields are found by their label, whatever the
 * template: the same locators serve every form the engine generates.
 */
export class PageDocument {
  /** The page's content: the read-only view's values are checked against it. */
  readonly principal
  readonly statut
  readonly boutonEnregistrer
  readonly boutonAnnuler
  /** The quick entry's cancel button. */
  readonly boutonReinitialiser
  /** Read-only: back to the caller. */
  readonly lienRetour
  /** Read-only: why the document is locked. */
  readonly avisLectureSeule
  /** Read-only: "Le <date>, par <auteur> (<rôle>)". */
  readonly auteur
  /** Quick entry of a template linked to a client: the client search. */
  readonly client

  constructor(private readonly page: Page) {
    this.principal = page.getByRole('main')
    this.statut = this.principal.getByRole('group', { name: 'Statut' })
    this.boutonEnregistrer = this.principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAnnuler = this.principal.getByRole('button', { name: 'Annuler' })
    this.boutonReinitialiser = this.principal.getByRole('button', { name: 'Réinitialiser' })
    this.lienRetour = this.principal.getByRole('link', { name: 'Retour' })
    this.avisLectureSeule = this.principal.getByRole('alert').filter({ hasText: 'Vous ne pouvez pas modifier' })
    this.auteur = this.principal.getByText(/^Le .+, par /)
    this.client = this.principal.getByRole('combobox', { name: 'Client', exact: true })
  }

  /** A text field: short text, text area, rich text, address part or table cell ("<ligne> — <colonne>"). */
  champ(libelle: string) {
    return this.principal.getByRole('textbox', { name: libelle, exact: true })
  }

  /** A drop-down list. */
  liste(libelle: string) {
    return this.principal.getByRole('combobox', { name: libelle, exact: true })
  }

  /** A field made of several controls, named by its label: radio buttons, checkboxes, address, date. */
  groupe(libelle: string) {
    return this.principal.getByRole('group', { name: libelle, exact: true })
  }

  /** A single checkbox field, or one option of a checkbox list. */
  caseACocher(libelle: string) {
    return this.principal.getByRole('checkbox', { name: libelle, exact: true })
  }

  /** A radio button of the `groupe` field. */
  boutonRadio(groupe: string, option: string) {
    return this.groupe(groupe).getByRole('radio', { name: option, exact: true })
  }

  /** An option of the open drop-down list. */
  option(libelle: string) {
    return this.page.getByRole('option', { name: libelle, exact: true })
  }

  /** The subtitle's link to the client file. */
  lienClient(nomComplet: string) {
    return this.principal.getByRole('link', { name: nomComplet, exact: true })
  }

  async ouvrir(id: string) {
    await this.page.goto(`/documents/${id}`)
  }

  async remplir(libelle: string, valeur: string) {
    await this.champ(libelle).fill(valeur)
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

  async effacerDate(libelle: string) {
    await this.groupe(libelle).getByRole('spinbutton', { name: 'Année' }).click()
    await this.page.keyboard.press('ControlOrMeta+A')
    await this.page.keyboard.press('Backspace')
  }

  async choisirStatut(statut: string) {
    await this.statut.getByRole('button', { name: statut }).click()
  }

  /** `nomComplet`: the option's name starts with it, then the details telling namesakes apart. */
  async choisirClient(recherche: string, nomComplet: string) {
    await this.client.fill(recherche)
    await this.page.getByRole('option', { name: new RegExp(`^${nomComplet}`) }).click()
  }

  async enregistrer() {
    await this.boutonEnregistrer.click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }

  async reinitialiser() {
    await this.boutonReinitialiser.click()
  }

  async retourner() {
    await this.lienRetour.click()
  }

  async ouvrirDossierClient(nomComplet: string) {
    await this.lienClient(nomComplet).click()
  }
}
