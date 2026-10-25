import { useLocationHistoryTracker } from './useLocationHistoryTracker'

/**
 * Renders nothing; records location history for the hybrid-back pattern. Mount
 * once near the app root, inside the Router (e.g. in the app's GlobalTemplate),
 * so `PageContainer`'s back button can restore a list's filters via `navigate(-1)`.
 */
const LocationHistoryTracker = (): null => {
  useLocationHistoryTracker()
  return null
}

export default LocationHistoryTracker
