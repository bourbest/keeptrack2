import type { Page } from '@playwright/test'

const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The template editor (`/form-templates/new`, `/form-templates/:id`): name, Save and Back in the header; the Champs tab
 * (palette | canvas of sections and fields | attributes of the selection), Propriétés and Aperçu. The preview's fields
 * are the form engine's: `PageDocument` finds them. Fields and sections are moved through their menus and buttons, not
 * by drag and drop.
 */
export class PageEditeurModele {
  readonly principal
  /** The template's name, in place of a page title. */
  readonly nom
  readonly lienRetour
  readonly boutonEnregistrer
  readonly boutonAjouterSection
  /** The attributes' title: the selected field's type, or "Section N". */
  readonly titreAttributs
  /** In place of the attributes while nothing is selected. */
  readonly aucuneSelection
  readonly boutonAjouterOption
  readonly boutonAfficherArchives
  /** Propriétés tab of a system template: what stays locked. */
  readonly avisModeleSysteme
  /** Aperçu tab: submits the preview's form, saves nothing. */
  readonly boutonValider
  /** Aperçu tab: the submitted values, read-only. */
  readonly consultation

  constructor(private readonly page: Page) {
    this.principal = page.getByRole('main')
    // Required fields carry "*" in their label: exact names.
    this.nom = this.principal.getByRole('textbox', { name: 'Nom du modèle de formulaire', exact: true })
    this.lienRetour = this.principal.getByRole('link', { name: 'Retour' })
    this.boutonEnregistrer = this.principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAjouterSection = this.principal.getByRole('button', { name: 'Ajouter une section' })
    this.titreAttributs = this.principal.getByRole('heading', { level: 3 })
    this.aucuneSelection = this.principal.getByText('Sélectionnez une section ou un champ')
    this.boutonAjouterOption = this.principal.getByRole('button', { name: 'Ajouter une option' })
    this.boutonAfficherArchives = this.principal.getByRole('button', { name: 'Afficher les archivés' })
    this.avisModeleSysteme = this.principal.getByRole('alert').filter({ hasText: 'Modèle système' })
    this.boutonValider = this.principal.getByRole('button', { name: 'Valider' })
    this.consultation = this.principal.getByRole('region', { name: 'Consultation' })
  }

  /** Champs, Propriétés, Aperçu; a tab holding an error also reads "Contient des erreurs". */
  onglet(libelle: string) {
    return this.principal.getByRole('tab', { name: new RegExp(`^${libelle}`) })
  }

  /** A palette tile, by its control type ("Texte court", "Liste déroulante"…). */
  controle(type: string) {
    return this.principal.getByRole('button', { name: type, exact: true })
  }

  /** A section of the canvas, numbered from 1: a group named "Section N · K colonne(s)". */
  section(numero: number) {
    return this.principal.getByRole('group', { name: new RegExp(`^Section ${numero} · `) })
  }

  /** A section's fields, in their order. */
  champsDeLaSection(numero: number) {
    return this.section(numero).getByRole('listitem')
  }

  /** A field of the canvas, named "<type> · <libellé>". */
  champ(type: string, libelle: string) {
    return this.principal.getByRole('button', { name: `${type} · ${libelle}`, exact: true })
  }

  champDeLaSection(numero: number, type: string, libelle: string) {
    return this.section(numero).getByRole('button', { name: `${type} · ${libelle}`, exact: true })
  }

  /** The lock in place of a system field's menu. */
  verrouChamp(type: string, libelle: string) {
    return (
      this.principal
        .getByRole('listitem')
        // `has` is relative to the item: a locator from the page.
        .filter({ has: this.page.getByRole('button', { name: `${type} · ${libelle}`, exact: true }) })
        .getByRole('img', { name: 'Champ système : ni déplaçable ni supprimable' })
    )
  }

  boutonActionsChamp(libelle: string) {
    return this.principal.getByRole('button', { name: `Actions du champ ${libelle}`, exact: true })
  }

  boutonMonterSection(numero: number) {
    return this.principal.getByRole('button', { name: `Monter la section ${numero}`, exact: true })
  }

  boutonDescendreSection(numero: number) {
    return this.principal.getByRole('button', { name: `Descendre la section ${numero}`, exact: true })
  }

  boutonSupprimerSection(numero: number) {
    return this.principal.getByRole('button', { name: `Supprimer la section ${numero}`, exact: true })
  }

  /**
   * A text attribute of the selection, or a template property. A choice list's options have the same labels: the
   * field's own come first.
   */
  attribut(libelle: string) {
    return this.principal.getByRole('textbox', { name: libelle, exact: true }).first()
  }

  /** A number attribute ("Longueur maximum", "Hauteur minimum (px)"…). */
  nombreAttribut(libelle: string) {
    return this.principal.getByRole('spinbutton', { name: libelle, exact: true })
  }

  caseAttribut(libelle: string) {
    return this.principal.getByRole('checkbox', { name: libelle, exact: true })
  }

  /** A drop-down attribute: its name is the label followed by the value. */
  listeAttribut(libelle: string) {
    return this.principal.getByRole('combobox', { name: new RegExp(`^${echapper(libelle)}`) })
  }

  /** A date attribute, or a property's radio buttons: a group named by its label. */
  groupe(libelle: string) {
    return this.principal.getByRole('group', { name: libelle, exact: true })
  }

  /** A choice of the selected list field, numbered from 1, archived ones included. */
  option(numero: number) {
    return this.principal.getByRole('group', { name: `Option ${numero}`, exact: true })
  }

  /** A text attribute of the `numero` choice ("Libellé français", "Libellé anglais"). */
  champOption(numero: number, libelle: string) {
    return this.option(numero).getByRole('textbox', { name: libelle, exact: true })
  }

  caseOption(numero: number, libelle: string) {
    return this.option(numero).getByRole('checkbox', { name: libelle, exact: true })
  }

  /** A property's radio button. */
  boutonRadio(groupe: string, option: string) {
    return this.groupe(groupe).getByRole('radio', { name: option, exact: true })
  }

  async ouvrir(id: string) {
    await this.page.goto(`/form-templates/${id}`)
  }

  async ouvrirCreation() {
    await this.page.goto('/form-templates/new')
  }

  async renommer(nom: string) {
    await this.nom.fill(nom)
  }

  async allerAOnglet(libelle: string) {
    await this.onglet(libelle).click()
  }

  /** A click on a palette tile: at the end of the selected section, else of the last one. */
  async ajouterControle(type: string) {
    await this.controle(type).click()
  }

  async ajouterSection() {
    await this.boutonAjouterSection.click()
  }

  async selectionnerSection(numero: number) {
    await this.section(numero)
      .getByRole('button', { name: new RegExp(`^Section ${numero} · `) })
      .click()
  }

  async selectionnerChamp(type: string, libelle: string) {
    await this.champ(type, libelle).click()
  }

  /** `action`: "Monter", "Descendre", "Déplacer vers la section N" or "Supprimer". */
  async agirSurChamp(libelle: string, action: string) {
    await this.boutonActionsChamp(libelle).click()
    await this.page.getByRole('menuitem', { name: action, exact: true }).click()
  }

  async monterSection(numero: number) {
    await this.boutonMonterSection(numero).click()
  }

  async descendreSection(numero: number) {
    await this.boutonDescendreSection(numero).click()
  }

  async supprimerSection(numero: number) {
    await this.boutonSupprimerSection(numero).click()
  }

  async remplirAttribut(libelle: string, valeur: string) {
    await this.attribut(libelle).fill(valeur)
  }

  async remplirNombreAttribut(libelle: string, valeur: string) {
    await this.nombreAttribut(libelle).fill(valeur)
  }

  async cocherAttribut(libelle: string) {
    await this.caseAttribut(libelle).check()
  }

  async choisirAttribut(libelle: string, valeur: string) {
    await this.listeAttribut(libelle).click()
    await this.page.getByRole('option', { name: valeur, exact: true }).click()
  }

  /** `date`: "AAAA-MM-JJ", typed section by section. */
  async saisirDateAttribut(libelle: string, date: string) {
    await this.groupe(libelle).getByRole('spinbutton', { name: 'Année' }).click()
    await this.page.keyboard.type(date.replaceAll('-', ''))
  }

  async remplirOption(numero: number, libelle: string, valeur: string) {
    await this.champOption(numero, libelle).fill(valeur)
  }

  async ajouterOption() {
    await this.boutonAjouterOption.click()
  }

  async afficherOptionsArchivees() {
    await this.boutonAfficherArchives.click()
  }

  async choisirPropriete(groupe: string, option: string) {
    await this.boutonRadio(groupe, option).check()
  }

  async enregistrer() {
    await this.boutonEnregistrer.click()
  }

  async retourner() {
    await this.lienRetour.click()
  }

  async valider() {
    await this.boutonValider.click()
  }
}
