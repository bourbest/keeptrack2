import type { Download, Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** The client list (`/clients`): search, active / archived view, pagination, and the actions on checked files. */
export class PageClients {
  readonly liste
  readonly lienCreer
  readonly boutonExporter
  /** "N dossier(s) sélectionné(s)", above the table while files are checked. */
  readonly selection
  readonly boutonArchiver
  readonly boutonRestaurer
  readonly boutonSupprimer
  /** "1–25 sur 132". */
  readonly plage
  /** In place of the table: no file, no archived file, or no file starting with the search. */
  readonly etatVide

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.liste = new PageListe(principal, { recherche: 'Rechercher par prénom nom', vue: 'Dossiers affichés' })
    this.lienCreer = principal.getByRole('link', { name: 'Créer un dossier' })
    this.boutonExporter = principal.getByRole('button', { name: 'Exporter les participants actifs' })
    this.selection = principal.getByText(/^\d+ dossiers? sélectionnés?$/)
    this.boutonArchiver = principal.getByRole('button', { name: 'Archiver', exact: true })
    this.boutonRestaurer = principal.getByRole('button', { name: 'Récupérer', exact: true })
    this.boutonSupprimer = principal.getByRole('button', { name: 'Supprimer définitivement' })
    this.plage = principal.getByText(/^\d+–\d+ sur \d+$/)
    this.etatVide = principal.getByText(/^Aucun dossier/)
  }

  /** A file's row, by its full name (the row's checkbox is named after it). */
  ligne(nomComplet: string) {
    // `has` is relative to the row: a locator from the page.
    const caseDossier = this.page.getByRole('checkbox', { name: `Sélectionner ${nomComplet}`, exact: true })
    return this.liste.lignes.filter({ has: caseDossier })
  }

  caseDossier(nomComplet: string) {
    return this.liste.caseACocher(`Sélectionner ${nomComplet}`)
  }

  async ouvrir() {
    await this.page.goto('/clients')
  }

  async afficherLesArchives() {
    await this.page.goto('/clients?archived=true')
  }

  async ouvrirDossier(nomComplet: string) {
    // The first and last names link to the same file.
    await this.ligne(nomComplet).getByRole('link').first().click()
  }

  async cocher(...nomsComplets: string[]) {
    for (const nom of nomsComplets) await this.liste.cocher(`Sélectionner ${nom}`)
  }

  async toutSelectionner() {
    await this.liste.cocher('Tout sélectionner sur la page')
  }

  async archiver() {
    await this.boutonArchiver.click()
  }

  async restaurer() {
    await this.boutonRestaurer.click()
  }

  async supprimer() {
    await this.boutonSupprimer.click()
  }

  async creerDossier() {
    await this.lienCreer.click()
  }

  /** The download the export starts. */
  async exporter(): Promise<Download> {
    const telechargement = this.page.waitForEvent('download')
    await this.boutonExporter.click()
    return telechargement
  }
}
