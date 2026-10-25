import { useHideBootSplash } from './HideBootSplash-hooks'

/** Renders nothing: place it under the providers that gate rendering, so the splash goes once the app can paint. */
const HideBootSplash = () => {
  useHideBootSplash()
  return null
}

export default HideBootSplash
