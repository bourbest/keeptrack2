import type { TFunction } from '@ds/core/i18n'
import {
  ErrorDescriptor,
  ErrorHandler,
  ErrorOverrides,
  ErrorPresentation,
  ErrorRegistry,
} from './types'

const contextual: ErrorHandler = () => ({ role: 'contextual' })

// Everything is `contextual` except `conflict` (a `blocking` reload dialog).
// Apps re-role per kind via `ErrorProvider.registry`.
export const defaultRegistry: ErrorRegistry = {
  fieldValidation: contextual,
  conflict: (descriptor, t) => ({
    role: 'blocking',
    title: t('conflictTitle', { ns: 'global' }),
    content: descriptor.messages.join('\n') || t('conflict', { ns: 'global' }),
    confirmLabel: t('conflictReload', { ns: 'global' }),
    cancelLabel: t('dialog.close', { ns: 'global' }),
    onConfirm: () => window.location.reload(),
  }),
  notFound: contextual,
  unauthorized: contextual,
  serverError: contextual,
  network: contextual,
  translated: contextual,
  unknown: contextual,
}

export const mergeRegistry = (overrides?: ErrorOverrides): ErrorRegistry => ({
  ...defaultRegistry,
  ...overrides,
})

// Precedence: per-call override → registry entry → `unknown` → `contextual`
// floor. A handler returning `undefined` defers to the next tier.
export const resolvePresentation = (
  descriptor: ErrorDescriptor,
  registry: ErrorRegistry,
  t: TFunction,
  overrides?: ErrorOverrides,
): ErrorPresentation => {
  const tiers: (ErrorHandler | undefined)[] = [
    overrides?.[descriptor.kind],
    registry[descriptor.kind],
    registry.unknown,
  ]
  for (const handler of tiers) {
    const presentation = handler?.(descriptor, t)
    if (presentation) return presentation
  }
  return { role: 'contextual' }
}
