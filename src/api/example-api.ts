import { HttpError } from '@ds/core/utils/http'
import type { Example, ExampleListEntry } from '@src/types/example'
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { examplesMock, matchesSearch } from './mock/examples-mock'
import { mockResponse } from './mock/mock-latency'

// Mock API: reads come from `examplesMock`, writes are acknowledged but never stored.
const SCOPE = 'examples'

export const exampleQueryKeys = {
  all: [SCOPE] as const,
  detail: (id: number) => [SCOPE, 'detail', id] as const,
}

export interface ExamplesParams {
  searchTerm: string
  offset: number
  limit: number
}

const getExamples = async ({ searchTerm, offset, limit }: ExamplesParams): Promise<ExampleListEntry[]> =>
  mockResponse(
    examplesMock
      .filter((example) => matchesSearch(example, searchTerm))
      .slice(offset, offset + limit)
      .map((example) => ({ ...example, fullName: `${example.firstName} ${example.lastName}` })),
  )

const getExample = async (id: number): Promise<Example> => {
  const example = examplesMock.find((c) => c.id === id)
  // A 404 so PageContainer's resource mode renders its NotFound surface.
  if (!example) throw new HttpError('Request failed with status code 404', 404)
  return mockResponse(example)
}

const updateExample = async (example: Example): Promise<Example> => mockResponse(example)

export function useGetExamples(params: ExamplesParams): UseQueryResult<ExampleListEntry[]> {
  return useQuery({
    queryKey: [...exampleQueryKeys.all, params],
    queryFn: () => getExamples(params),
  })
}

export function useGetExample(id: number): UseQueryResult<Example> {
  return useQuery({
    queryKey: exampleQueryKeys.detail(id),
    queryFn: () => getExample(id),
  })
}

export function useUpdateExample() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateExample,
    // Nothing is persisted: the saved values live only in this tab's query cache.
    onSuccess: (example) => queryClient.setQueryData(exampleQueryKeys.detail(example.id), example),
  })
}
