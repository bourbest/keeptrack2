/** A text in both languages of the app. */
export interface Labels {
  fr: string
  en: string
}

/**
 * Attributes the frontend does not know, kept by the API module and sent back unchanged: the old server replaces the
 * whole stored document on a PUT, so a dropped attribute would be erased. Never read it.
 */
export type Passthrough = Readonly<Record<string, unknown>>

/** One page of a paginated list. */
export interface Page<T> {
  totalCount: number
  items: T[]
}

/** Server-side pagination and sort of a list. `page` starts at 1. */
export interface PageRequest {
  page: number
  pageSize: number
  sortDirection?: 'asc' | 'desc'
}

/**
 * A resource before its first save: no id nor server timestamps yet. Its update form is the resource itself, which keeps
 * `passthrough`.
 */
export type Unsaved<T extends { id: string }> = Omit<T, 'id' | 'createdOn' | 'modifiedOn'>
