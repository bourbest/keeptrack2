import { useMediaQuery } from '@mui/material'

// Touch-primary devices (no hover + coarse pointer — phones, most tablets) are
// taken to have no hardware keyboard; anything with a fine pointer or hover
// (desktops, laptops, touchscreen laptops via their trackpad) is assumed to.
const NO_KEYBOARD = '(hover: none) and (pointer: coarse)'

/**
 * Best-effort detection of a hardware keyboard, reactive to the device's
 * pointer/hover traits. Defaults to `true` (no match) so the hint shows unless
 * we're confident the device is touch-only — a hidden hint is worse on a device
 * that can actually use it than a shown one that can't.
 */
export const useHasKeyboard = (): boolean => !useMediaQuery(NO_KEYBOARD)
