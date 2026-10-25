import { describeError } from '@src/errors/describe-error'
import i18n from '@src/i18n'
import { showSnackbar } from '@src/providers/snackbar'
import { MutationCache, QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      gcTime: Infinity,
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
  // Mutation feedback (`meta`, typed in src/@types/react-query.d.ts). A 401 that reaches here means the user gave up
  // signing in again and was signed out: nothing to report.
  mutationCache: new MutationCache({
    onSuccess: (_data, variables, _onMutateResult, mutation) => {
      // A batch (array of ids) gives its size to plural messages: "3 files archived".
      if (mutation.meta?.success)
        showSnackbar(i18n.t(mutation.meta.success, Array.isArray(variables) ? { count: variables.length } : {}))
    },
    onError: (error, _variables, _onMutateResult, mutation) => {
      if (mutation.meta?.inlineError || error.status === 401) return
      showSnackbar(describeError(error, i18n.t).message, 'error')
    },
  }),
})
