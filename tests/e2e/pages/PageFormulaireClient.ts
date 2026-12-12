import type { Page } from '@playwright/test'

export interface IdentiteClient {
  prenom: string
  nom: string
  sexe: string
  type: string
  pronom: string
}

export interface AdresseClient {
  numero: string
  rue: string
  ville: string
  codePostal: string
}

/** The client form (`/clients/new`, `/clients/:id/edit`): the client template rendered by the form engine. */
export class PageFormulaireClient {
  readonly prenom
  readonly nom
  readonly sexe
  readonly typeClient
  readonly pronom
  readonly courriel
  readonly telephonePrincipal
  readonly numero
  readonly rue
  readonly ville
  readonly codePostal
  readonly boutonEnregistrer
  readonly boutonAnnuler

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    // Required fields carry "*" in their label: exact names.
    this.prenom = principal.getByRole('textbox', { name: 'Prénom', exact: true })
    this.nom = principal.getByRole('textbox', { name: 'Nom', exact: true })
    this.sexe = principal.getByRole('group', { name: 'Sexe' })
    this.typeClient = principal.getByRole('combobox', { name: 'Type de participant' })
    this.pronom = principal.getByRole('group', { name: 'Pronom' })
    this.courriel = principal.getByRole('textbox', { name: 'Courriel', exact: true })
    this.telephonePrincipal = principal.getByRole('textbox', { name: 'Téléphone principal', exact: true })
    const adresse = principal.getByRole('group', { name: 'adresse' })
    this.numero = adresse.getByRole('textbox', { name: 'Numéro', exact: true })
    this.rue = adresse.getByRole('textbox', { name: 'Rue', exact: true })
    this.ville = adresse.getByRole('textbox', { name: 'Ville', exact: true })
    this.codePostal = adresse.getByRole('textbox', { name: 'Code postal', exact: true })
    this.boutonEnregistrer = principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAnnuler = principal.getByRole('button', { name: 'Annuler' })
  }

  async ouvrirCreation() {
    await this.page.goto('/clients/new')
  }

  async ouvrirModification(id: string) {
    await this.page.goto(`/clients/${id}/edit`)
  }

  async remplirIdentite({ prenom, nom, sexe, type, pronom }: IdentiteClient) {
    await this.prenom.fill(prenom)
    await this.nom.fill(nom)
    await this.sexe.getByRole('radio', { name: sexe }).check()
    await this.typeClient.click()
    await this.page.getByRole('option', { name: type, exact: true }).click()
    await this.pronom.getByRole('radio', { name: pronom }).check()
  }

  async remplirAdresse({ numero, rue, ville, codePostal }: AdresseClient) {
    await this.numero.fill(numero)
    await this.rue.fill(rue)
    await this.ville.fill(ville)
    await this.codePostal.fill(codePostal)
  }

  async enregistrer() {
    await this.boutonEnregistrer.click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }
}
