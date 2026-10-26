import {
  IconButton,
  Tooltip,
  type ExtendButtonBase,
  type IconButtonProps,
  type IconButtonTypeMap,
  type TooltipProps,
} from '@mui/material'
import type { ElementType, Ref } from 'react'

type TooltipOwnProps = Pick<TooltipProps, 'title' | 'placement'>

export type TooltipIconButtonTypeMap<
  AdditionalProps = object,
  RootComponent extends ElementType = IconButtonTypeMap['defaultComponent'],
> = IconButtonTypeMap<AdditionalProps & TooltipOwnProps, RootComponent>

export type TooltipIconButtonProps = IconButtonProps & TooltipOwnProps & { ref?: Ref<HTMLElement> }

/**
 * An icon button and its tooltip; a string `title` is also its accessible name unless `aria-label` says otherwise. A
 * disabled button sits in a `<span>` so that its tooltip still shows.
 */
const TooltipIconButton = ({ title, placement, ref, ...props }: TooltipIconButtonProps) => {
  const button = (
    <IconButton
      ref={ref}
      aria-label={typeof title === 'string' && title ? title : undefined}
      {...props}
    />
  )

  return (
    <Tooltip title={title} placement={placement}>
      {props.disabled ? <span>{button}</span> : button}
    </Tooltip>
  )
}

TooltipIconButton.displayName = 'TooltipIconButton'

export default TooltipIconButton as unknown as ExtendButtonBase<TooltipIconButtonTypeMap>
