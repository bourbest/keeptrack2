import { ButtonProps, MenuProps } from '@mui/material'
import { MouseEventHandler, type SyntheticEvent, useCallback, useId, useMemo, useRef, useState } from 'react'

/**
 * Hook for managing Material UI menu state and accessibility
 *
 * Provides a complete solution for managing menu state, including anchor element positioning,
 * open/close state, and proper accessibility attributes for both the trigger button and menu.
 *
 * @returns A tuple containing:
 * - buttonProps: Props object to spread on the button that triggers the menu
 * - menuProps: Props object to spread on the MUI Menu component
 * - handleMenuClose: Function to manually close the menu
 *
 * @example
 * ```tsx
 * const [buttonProps, menuProps, handleMenuClose] = useMenu()
 *
 * return (
 *   <>
 *     <Button {...buttonProps}>Menu</Button>
 *     <Menu {...menuProps}>
 *       <ActionMenuItem onClick={handleMenuClose}>Option 1</ActionMenuItem>
 *       <ActionMenuItem onClick={handleMenuClose}>Option 2</ActionMenuItem>
 *     </Menu>
 *   </>
 * )
 * ```
 */
export const useMenu = () => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const open = Boolean(anchorEl)
  const menuId = useId()
  const btnId = useId()

  const handleMenuOpen: MouseEventHandler<HTMLElement> = useCallback((event) => {
    setAnchorEl(event.currentTarget)
  }, [])

  const handleMenuClose = useCallback(() => {
    setAnchorEl(null)
  }, [])

  const menuProps = useMemo(
    () =>
      ({
        id: menuId,
        anchorEl,
        open,
        onClose: handleMenuClose,
        'aria-labelledby': btnId,
      }) satisfies MenuProps,
    [menuId, anchorEl, open, handleMenuClose, btnId],
  )

  const buttonProps = useMemo(
    () =>
      ({
        id: btnId,
        'aria-controls': open ? menuId : undefined,
        'aria-haspopup': 'true' as const,
        'aria-expanded': open ? 'true' : undefined,
        onClick: handleMenuOpen,
      }) satisfies ButtonProps,
    [btnId, open, menuId, handleMenuOpen],
  )

  return [buttonProps, menuProps, handleMenuClose] as const
}

/** Long enough to cross the gap between trigger and paper without the popover chasing the cursor. */
const CLOSE_DELAY_MS = 120

export interface UseHoverPopoverOptions {
  /**
   * Let the pointer enter the popover — needed when the content holds links or buttons.
   * Off by default so the popover can't steal the hover that keeps it open.
   */
  interactive?: boolean
}

/**
 * The hover counterpart to {@link useMenu}, returning the same tuple so it drops into
 * `ArrowPopover` (or any MUI `Popover`) unchanged — `[triggerProps, popoverProps, close]`.
 * Click and keyboard still work: the trigger opens on click and focus too, so keyboard and
 * touch users are not left without a way in.
 *
 * Hover opens; leaving closes after a short delay so moving the cursor from the trigger to the
 * paper doesn't close it mid-travel. Pass `interactive` when the content has links/buttons the
 * pointer must reach.
 *
 * @example
 * const [triggerProps, popoverProps] = useHoverPopover()
 * return (
 *   <>
 *     <IconButton {...triggerProps} />
 *     <ArrowPopover {...popoverProps}>…</ArrowPopover>
 *   </>
 * )
 */
export const useHoverPopover = ({ interactive = false }: UseHoverPopoverOptions = {}) => {
  const id = useId()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelClose = useCallback(() => {
    if (closeTimer.current === null) return
    clearTimeout(closeTimer.current)
    closeTimer.current = null
  }, [])

  const close = useCallback(() => {
    cancelClose()
    setAnchorEl(null)
  }, [cancelClose])

  // Delayed so moving the pointer from trigger to paper doesn't close it mid-travel.
  const scheduleClose = useCallback(() => {
    cancelClose()
    closeTimer.current = setTimeout(() => setAnchorEl(null), CLOSE_DELAY_MS)
  }, [cancelClose])

  // SyntheticEvent, not MouseEvent: the same handler serves onMouseEnter, onClick and onFocus.
  const open = useCallback(
    (event: SyntheticEvent<HTMLElement>) => {
      cancelClose()
      setAnchorEl(event.currentTarget)
    },
    [cancelClose],
  )

  const triggerProps = useMemo(
    () => ({
      'aria-controls': anchorEl ? id : undefined,
      'aria-haspopup': 'true' as const,
      'aria-expanded': anchorEl ? ('true' as const) : undefined,
      onMouseEnter: open,
      onMouseLeave: scheduleClose,
      onClick: open,
      onFocus: open,
      onBlur: close,
    }),
    [anchorEl, id, open, scheduleClose, close],
  )

  const popoverProps = useMemo(
    () => ({
      id,
      anchorEl,
      open: anchorEl !== null,
      onClose: close,
      disableRestoreFocus: true,
      // The popover must not consume the pointer, or leaving the trigger for the paper
      // would register as leaving both. When interactive, only the paper regains pointer
      // events and keeps itself open while hovered.
      sx: interactive ? { pointerEvents: 'none', '& .MuiPopover-paper': { pointerEvents: 'auto' } } : undefined,
      slotProps: interactive
        ? { paper: { onMouseEnter: cancelClose, onMouseLeave: scheduleClose } }
        : { root: { style: { pointerEvents: 'none' as const } } },
    }),
    [id, anchorEl, close, interactive, cancelClose, scheduleClose],
  )

  return [triggerProps, popoverProps, close] as const
}
