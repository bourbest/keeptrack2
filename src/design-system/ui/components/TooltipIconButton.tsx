import { IconButton, IconButtonProps, IconButtonTypeMap, Tooltip, TooltipProps } from '@mui/material'
import { ExtendButtonBase } from '@mui/material/ButtonBase'
import { ElementType, forwardRef } from 'react'

// Pick — not Omit — to avoid pulling in HTMLAttributes<HTMLDivElement> from
// TooltipProps, which would collide with IconButton's HTMLButtonElement-typed
// event handlers and make `onClick` etc. unsatisfiable for callers.
type TooltipExtraProps = Pick<
  TooltipProps,
  | 'title'
  | 'arrow'
  | 'placement'
  | 'describeChild'
  | 'disableFocusListener'
  | 'disableHoverListener'
  | 'disableInteractive'
  | 'disableTouchListener'
  | 'enterDelay'
  | 'enterNextDelay'
  | 'enterTouchDelay'
  | 'leaveDelay'
  | 'leaveTouchDelay'
  | 'followCursor'
  | 'open'
  | 'onOpen'
  | 'onClose'
  | 'slots'
  | 'slotProps'
>

export type TooltipIconButtonTypeMap<
  AdditionalProps = object,
  RootComponent extends ElementType = 'button',
> = IconButtonTypeMap<AdditionalProps & TooltipExtraProps, RootComponent>

export type TooltipIconButtonProps<
  RootComponent extends ElementType = 'button',
  AdditionalProps = object,
> = IconButtonProps<RootComponent, AdditionalProps & TooltipExtraProps>

const TooltipIconButtonImpl = forwardRef<HTMLElement, TooltipIconButtonProps>((props, ref) => {
  const {
    title,
    arrow,
    placement,
    describeChild,
    disableFocusListener,
    disableHoverListener,
    disableInteractive,
    disableTouchListener,
    enterDelay,
    enterNextDelay,
    enterTouchDelay,
    leaveDelay,
    leaveTouchDelay,
    followCursor,
    open,
    onOpen,
    onClose,
    slots,
    slotProps,
    ...buttonProps
  } = props

  const button = (
    <IconButton ref={ref as React.Ref<HTMLButtonElement>} {...(buttonProps as IconButtonProps)}>
      {props.children}
    </IconButton>
  )

  return (
    <Tooltip
      title={title}
      arrow={arrow}
      placement={placement}
      describeChild={describeChild}
      disableFocusListener={disableFocusListener}
      disableHoverListener={disableHoverListener}
      disableInteractive={disableInteractive}
      disableTouchListener={disableTouchListener}
      enterDelay={enterDelay}
      enterNextDelay={enterNextDelay}
      enterTouchDelay={enterTouchDelay}
      leaveDelay={leaveDelay}
      leaveTouchDelay={leaveTouchDelay}
      followCursor={followCursor}
      open={open}
      onOpen={onOpen}
      onClose={onClose}
      slots={slots}
      slotProps={slotProps}
    >
      <span>{button}</span>
    </Tooltip>
  )
})

TooltipIconButtonImpl.displayName = 'TooltipIconButton'

const TooltipIconButton = TooltipIconButtonImpl as unknown as ExtendButtonBase<TooltipIconButtonTypeMap>

export default TooltipIconButton
