import type { Page } from '@playwright/test'
import { PageChampsModele } from './PageChampsModele'

/**
 * The form engine's test bench (`/dev/form-engine`, dev builds only): any template as a form, its submitted values
 * read-only. Nothing is saved.
 */
export class PageBancMoteurFormulaire {
  /** The template's fields (`PageChampsModele`). */
  readonly champs
  readonly modele
  /** Templates with drafts only: the document status, outside the template. */
  readonly statut
  readonly boutonValider
  /** Shown until the form is submitted. */
  readonly aucuneSoumission
  /** The last submitted values, read-only (`TemplateView`). */
  readonly valeursSoumises
  /** "Valeurs soumises · <statut>". */
  readonly titreValeursSoumises
  /** Every heading of the submitted values, in order (field labels are not headings). */
  readonly titresValeursSoumises

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.champs = new PageChampsModele(page, principal)
    this.modele = principal.getByRole('combobox', { name: 'Modèle', exact: true })
    this.statut = principal.getByRole('combobox', { name: 'Statut', exact: true })
    this.boutonValider = principal.getByRole('button', { name: 'Valider' })
    this.aucuneSoumission = principal.getByText('Soumettez le formulaire pour voir ses valeurs.')
    this.valeursSoumises = principal.getByRole('region', { name: 'Valeurs soumises' })
    this.titreValeursSoumises = this.valeursSoumises.getByRole('heading', { level: 3 })
    this.titresValeursSoumises = this.valeursSoumises.getByRole('heading')
  }

  /** A heading of the template in the submitted values, at its level in the page's outline. */
  titreDuModele(titre: string, niveau: number) {
    return this.valeursSoumises.getByRole('heading', { name: titre, exact: true, level: niveau })
  }

  /** A table field of the submitted values, named by its label. */
  tableauValeursSoumises(libelle: string) {
    return this.valeursSoumises.getByRole('table', { name: libelle, exact: true })
  }

  async ouvrir(modeleId: string) {
    await this.page.goto(`/dev/form-engine?template=${modeleId}`)
  }

  async choisirModele(nom: string) {
    await this.modele.click()
    await this.page.getByRole('option', { name: nom, exact: true }).click()
  }

  async valider() {
    await this.boutonValider.click()
  }
}
