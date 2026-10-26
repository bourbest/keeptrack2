import type { Locator, Page } from '@playwright/test'

interface LibellesListe {
  /** `ListFilters`' `searchLabel`. */
  recherche?: string
  /** `ListFilters`' `viewLabel`. */
  vue?: string
}

/**
 * A list's `ListFilters` and `TableCard`, composed into a page's Page Object (no fixture). `racine` narrows it to one
 * card when the page has several tables.
 */
export class PageListe {
  readonly recherche
  readonly boutonEffacerRecherche
  readonly vue
  readonly boutonActifs
  readonly boutonArchives
  readonly tableau
  /** Body rows: the header's cells are `columnheader`, not `cell`. */
  readonly lignes
  readonly boutonPageSuivante
  readonly boutonPagePrecedente

  constructor(racine: Page | Locator, libelles: LibellesListe = {}) {
    this.recherche = racine.getByRole('textbox', { name: libelles.recherche })
    this.boutonEffacerRecherche = racine.getByRole('button', { name: 'Effacer la recherche' })
    this.vue = racine.getByRole('group', { name: libelles.vue })
    this.boutonActifs = this.vue.getByRole('button', { name: 'Actifs' })
    this.boutonArchives = this.vue.getByRole('button', { name: 'Archivés' })
    this.tableau = racine.getByRole('table')
    // `has` is relative to the row: a locator from the page, never one scoped by `racine`.
    this.lignes = this.tableau.getByRole('row').filter({ has: this.tableau.page().getByRole('cell') })
    this.boutonPageSuivante = racine.getByRole('button', { name: 'Aller à la page suivante' })
    this.boutonPagePrecedente = racine.getByRole('button', { name: 'Aller à la page précédente' })
  }

  ligne(texte: string) {
    return this.lignes.filter({ hasText: texte })
  }

  /** A row's or the header's checkbox, by its accessible name ("Sélectionner …", "Tout sélectionner …"). */
  caseACocher(libelle: string) {
    return this.tableau.getByRole('checkbox', { name: libelle, exact: true })
  }

  async rechercher(texte: string) {
    await this.recherche.fill(texte)
  }

  async effacerRecherche() {
    await this.boutonEffacerRecherche.click()
  }

  async afficherArchives() {
    await this.boutonArchives.click()
  }

  async afficherActifs() {
    await this.boutonActifs.click()
  }

  async cocher(libelle: string) {
    await this.caseACocher(libelle).check()
  }

  async allerPageSuivante() {
    await this.boutonPageSuivante.click()
  }

  async allerPagePrecedente() {
    await this.boutonPagePrecedente.click()
  }
}
