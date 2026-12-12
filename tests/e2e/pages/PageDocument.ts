import type { Page } from '@playwright/test'
import { PageChampsModele } from './PageChampsModele'

/**
 * A document's page: new (`/clients/:id/documents/new/:formId`), existing (`/documents/:id`, read-only when the user may
 * not change it) or quick entry (`/fill-form/:formId`). The template's fields are found by their label, whatever the
 * template (`PageChampsModele`).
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
  private readonly champs

  constructor(private readonly page: Page) {
    this.principal = page.getByRole('main')
    this.champs = new PageChampsModele(page, this.principal)
    this.statut = this.principal.getByRole('group', { name: 'Statut' })
    this.boutonEnregistrer = this.principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAnnuler = this.principal.getByRole('button', { name: 'Annuler' })
    this.boutonReinitialiser = this.principal.getByRole('button', { name: 'Réinitialiser' })
    this.lienRetour = this.principal.getByRole('link', { name: 'Retour' })
    this.avisLectureSeule = this.principal.getByRole('alert').filter({ hasText: 'Vous ne pouvez pas modifier' })
    this.auteur = this.principal.getByText(/^Le .+, par /)
    this.client = this.principal.getByRole('combobox', { name: 'Participant', exact: true })
  }

  /** See `PageChampsModele`. */
  champ(libelle: string) {
    return this.champs.champ(libelle)
  }

  liste(libelle: string) {
    return this.champs.liste(libelle)
  }

  groupe(libelle: string) {
    return this.champs.groupe(libelle)
  }

  caseACocher(libelle: string) {
    return this.champs.caseACocher(libelle)
  }

  boutonRadio(groupe: string, option: string) {
    return this.champs.boutonRadio(groupe, option)
  }

  option(libelle: string) {
    return this.champs.option(libelle)
  }

  /** The subtitle's link to the client file. */
  lienClient(nomComplet: string) {
    return this.principal.getByRole('link', { name: nomComplet, exact: true })
  }

  async ouvrir(id: string) {
    await this.page.goto(`/documents/${id}`)
  }

  async remplir(libelle: string, valeur: string) {
    await this.champs.remplir(libelle, valeur)
  }

  async ajouterALaFin(libelle: string, texte: string) {
    await this.champs.ajouterALaFin(libelle, texte)
  }

  async choisirDansListe(libelle: string, option: string) {
    await this.champs.choisirDansListe(libelle, option)
  }

  async choisirOption(groupe: string, option: string) {
    await this.champs.choisirOption(groupe, option)
  }

  async cocher(libelle: string) {
    await this.champs.cocher(libelle)
  }

  async saisirDate(libelle: string, date: string) {
    await this.champs.saisirDate(libelle, date)
  }

  async effacerDate(libelle: string) {
    await this.champs.effacerDate(libelle)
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
