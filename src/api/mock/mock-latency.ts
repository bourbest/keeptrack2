const MOCK_LATENCY_MS = 300

/** Resolves a deep copy of `value` after a simulated network delay, so callers never share the mock's objects. */
export const mockResponse = <T>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), MOCK_LATENCY_MS))
