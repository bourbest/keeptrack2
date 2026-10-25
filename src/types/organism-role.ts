/** A role in the organism (worker, volunteer…), shown as the author's role on documents. Read-only. */
export interface OrganismRole {
  code: string
  /** French name stored in the database: fallback when `enum.organismRole.<code>` has no translation. */
  name: string
}
