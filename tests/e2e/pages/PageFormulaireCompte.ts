import type { Page } from '@playwright/test'

export interface NouveauCompte {
  codeUtilisateur: string
  prenom: string
  nom: string
  role: string
  motDePasse: string
  confirmation?: string
}

/** The account form (`/accounts/new`, `/accounts/:id`): identity, organism role, password and permissions. */
export class PageFormulaireCompte {
  readonly codeUtilisateur
  readonly role
  readonly prenom
  readonly nom
  readonly motDePasse
  readonly confirmation
  /** The permissions' fieldset. */
  readonly droits
  /** The "Archivé" chip of an archived account. */
  readonly puceArchive
  readonly lienDossiersBloques
  readonly boutonEnregistrer
  readonly boutonAnnuler
  /** The refused save, above the buttons (inline, not a toast). */
  readonly erreur

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    // Required fields carry "*" in their label: exact names.
    this.codeUtilisateur = principal.getByRole('textbox', { name: 'Code utilisateur', exact: true })
    this.role = principal.getByRole('combobox', { name: 'Rôle dans l’organisme' })
    this.prenom = principal.getByRole('textbox', { name: 'Prénom', exact: true })
    this.nom = principal.getByRole('textbox', { name: 'Nom', exact: true })
    this.motDePasse = principal.getByRole('textbox', { name: 'Mot de passe', exact: true })
    this.confirmation = principal.getByRole('textbox', { name: 'Confirmer le mot de passe', exact: true })
    this.droits = principal.getByRole('group', { name: 'Droits' })
    this.puceArchive = principal.getByText('Archivé', { exact: true })
    this.lienDossiersBloques = principal.getByRole('link', { name: 'Dossiers bloqués' })
    this.boutonEnregistrer = principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAnnuler = principal.getByRole('button', { name: 'Annuler' })
    this.erreur = principal.getByRole('alert')
  }

  /** A permission's checkbox: its name is the label followed by the description. */
  droit(libelle: string) {
    return this.droits.getByRole('checkbox', { name: new RegExp(`^${libelle}`) })
  }

  async ouvrirCreation() {
    await this.page.goto('/accounts/new')
  }

  async ouvrirModification(id: string) {
    await this.page.goto(`/accounts/${id}`)
  }

  async choisirRole(libelle: string) {
    await this.role.click()
    await this.page.getByRole('option', { name: libelle, exact: true }).click()
  }

  async remplir({ codeUtilisateur, prenom, nom, role, motDePasse, confirmation = motDePasse }: NouveauCompte) {
    await this.codeUtilisateur.fill(codeUtilisateur)
    await this.choisirRole(role)
    await this.prenom.fill(prenom)
    await this.nom.fill(nom)
    await this.motDePasse.fill(motDePasse)
    await this.confirmation.fill(confirmation)
  }

  async cocherDroit(libelle: string) {
    await this.droit(libelle).check()
  }

  async decocherDroit(libelle: string) {
    await this.droit(libelle).uncheck()
  }

  async enregistrer() {
    await this.boutonEnregistrer.click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }

  async ouvrirDossiersBloques() {
    await this.lienDossiersBloques.click()
  }
}
