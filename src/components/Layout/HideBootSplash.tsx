import { useEffect } from 'react'

const MIN_DISPLAY_MS = 600

/**
 * Fades out the pure-HTML boot splash in index.html once mounted (place it under the providers that gate rendering).
 * Kept up at least `MIN_DISPLAY_MS` from when it painted, so a fast boot doesn't flash it.
 */
const HideBootSplash = () => {
  useEffect(() => {
    const splash = document.getElementById('app-boot-splash')
    if (!splash) return
    const startedAt = Number(splash.dataset.startedAt ?? 0)
    const timer = setTimeout(
      () => splash.classList.add('app-boot-splash--hide'),
      Math.max(0, startedAt + MIN_DISPLAY_MS - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [])

  return null
}

export default HideBootSplash
