import type * as yup from '@ds/core/yup'
import { createContext, useContext } from 'react'
import type { DataGridPageController } from './types'

// Stored untyped (a controller for *some* row/filter shape); the public hook
// re-applies the caller's generics as an assertion — same trade-off as every
// typed-context helper. Storing `unknown` sidesteps the function-parameter
// variance problems a concrete placeholder generic would create at the provider.
const DataGridPageContext = createContext<unknown>(null)

export const DataGridPageProvider = DataGridPageContext.Provider

/**
 * Read the enclosing `DataGridPage`'s URL-state controller from any node
 * rendered inside it (an `actions` button, a tab label, the filter form, a
 * column's `renderCell`, …). The generics are a caller assertion.
 *
 * Throws when called outside a `DataGridPage`.
 */
export const useDataGridPageContext = <
  TRow,
  TFilters extends yup.AnyObject,
>(): DataGridPageController<TRow, TFilters> => {
  const ctx = useContext(DataGridPageContext)
  if (ctx === null) {
    throw new Error('useDataGridPageContext must be called inside a <DataGridPage>')
  }
  return ctx as DataGridPageController<TRow, TFilters>
}
