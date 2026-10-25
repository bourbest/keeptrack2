import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { FormMode } from '../components/Form'
import { DialogBoundaryContext } from '../dashboard/dialogBoundary'
import DialogHost from './DialogHost'
import { DialogContextValue, DialogDescriptor, DialogInstance, OpenInput } from './types'

const DialogContext = createContext<DialogContextValue | null>(null)

export const useDialogContext = (): DialogContextValue => {
  const ctx = useContext(DialogContext)
  if (!ctx) throw new Error('A dialog hook was used outside of a <DialogProvider>.')
  return ctx
}

let instanceCounter = 0
const nextInstanceId = () => `dialog-${(instanceCounter += 1)}`

export interface DialogProviderProps {
  children: ReactNode
}

// Rendered once at the app root, above the routes. Holds the stack of open
// instances and renders each instance's DialogHost at the provider's position
// in the tree. A host mounts when pushed and removes itself after the MUI exit
// transition (see DialogHost). MUI's ModalManager handles stacking, scroll-lock,
// focus-trap and aria-hidden across instances — the provider reimplements none
// of it. App-wide providers (theme, QueryClient, i18n, router, auth) must sit
// above DialogProvider so dialog content can read their context.
const DialogProvider = ({ children }: DialogProviderProps) => {
  const [instances, setInstances] = useState<DialogInstance[]>([])

  const push = useCallback(
    (
      descriptor: DialogDescriptor,
      openInput: OpenInput<unknown>,
      resolve: (result: unknown) => void,
      mode?: FormMode,
    ): DialogInstance => {
      const instance: DialogInstance = {
        instanceId: nextInstanceId(),
        descriptor,
        openInput,
        resolve,
        mode,
      }
      // Pushed in commit order — consecutive opens register on consecutive
      // commits, so nested opens need no deferral hack.
      setInstances((prev) => [...prev, instance])
      return instance
    },
    [],
  )

  const remove = useCallback((instanceId: string) => {
    setInstances((prev) => prev.filter((i) => i.instanceId !== instanceId))
  }, [])

  const value = useMemo<DialogContextValue>(() => ({ push, remove }), [push, remove])

  return (
    <DialogContext.Provider value={value}>
      {children}
      {/* Each host is flagged as a dialog boundary so a FormContainer inside dialog
          content refuses `pageActions` (it belongs to `useFormDialog`). */}
      {instances.map((instance) => (
        <DialogBoundaryContext.Provider key={instance.instanceId} value>
          <DialogHost instance={instance} onClosed={() => remove(instance.instanceId)} />
        </DialogBoundaryContext.Provider>
      ))}
    </DialogContext.Provider>
  )
}

export default DialogProvider
