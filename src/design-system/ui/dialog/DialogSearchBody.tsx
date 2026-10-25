import Icon from '../components/Icon'
import {
  Box,
  Dialog,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  type DialogProps,
} from '@mui/material'
import { Fragment, useId, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import ActionFooter from '../components/ActionFooter'
import { useListNavigation } from '../components/useListNavigation'
import ControlledSearchField from '../input/ControlledSearchField'
import { Shortcut } from '../shortcut'
import { surfaceGutter } from '../theme/surface'
import { Caption } from '../typography'
import DialogBand from './DialogBand'
import DialogScrollRegion, { scrollingPaperSx } from './DialogScrollRegion'
import { SearchDialogItem } from './types'

// The keyboard legend, rendered as caps + label. Order is the render order;
// each entry's caps/label come from `search.hints.<action>` in the locale.
const HINT_ACTIONS = ['navigate', 'open', 'close'] as const

interface DialogSearchBodyProps {
  /** MUI `<Dialog open>` — driven by the lifecycle (false animates out). */
  open: boolean
  fullWidth?: boolean
  maxWidth?: DialogProps['maxWidth']
  /** Rows to search across (snapshotted at open). */
  items: SearchDialogItem[]
  placeholder?: string
  /** Backdrop / Escape dismissal — wired to the lifecycle's `dismiss`. */
  onDismiss: () => void
  /** Dialog transition `onExited` — wired to the lifecycle's `handleExited`. */
  onExited: () => void
  /** A row was chosen — closes the dialog, resolving the opener with it. */
  onSelect: (item: SearchDialogItem) => void
}

/**
 * The 'search' dialog variant's body: a search field over a filtered,
 * grouped, keyboard-navigable list. Owns the transient query / highlight state
 * (the host stays non-generic and free of search-only hooks). ↑/↓ move the
 * highlight, Enter selects, Esc dismisses (handled by the Dialog).
 */
const DialogSearchBody = ({
  open,
  fullWidth,
  maxWidth,
  items,
  placeholder,
  onDismiss,
  onExited,
  onSelect,
}: DialogSearchBodyProps) => {
  const { t } = useTranslation('global')
  const listId = useId()

  // A throwaway form just to host the query through ControlledSearchField — the
  // search field is the same one used everywhere, so it looks consistent. No
  // schema/validation: the query is transient and never submitted.
  const { control, watch, setFocus } = useForm<{ query: string | null }>({
    defaultValues: { query: null },
  })
  const query = watch('query') ?? ''

  // Filter on label + group + keywords; an empty query shows everything.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) =>
      [item.label, item.group, ...(item.keywords ?? [])].filter(Boolean).join(' ').toLowerCase().includes(q),
    )
  }, [items, query])

  // Bucket filtered items by group (preserving first-seen order) so each group's
  // rows render contiguously. `flat` is the same items in render order — the
  // canonical list the ↑/↓ highlight and Enter selection index into.
  const { sections, flat } = useMemo(() => {
    const order: string[] = []
    const byGroup = new Map<string, SearchDialogItem[]>()
    for (const item of filtered) {
      const g = item.group ?? ''
      if (!byGroup.has(g)) {
        byGroup.set(g, [])
        order.push(g)
      }
      byGroup.get(g)!.push(item)
    }
    const flatItems: SearchDialogItem[] = []
    const built = order.map((group) => {
      const groupItems = byGroup.get(group)!
      const start = flatItems.length
      flatItems.push(...groupItems)
      return { group, items: groupItems, start }
    })
    return { sections: built, flat: flatItems }
  }, [filtered])

  // The field keeps focus while the highlight moves over the list, so the query
  // stays typeable — the `'virtual'` half of `useListNavigation`.
  const nav = useListNavigation({
    count: flat.length,
    focus: 'virtual',
    onActivate: (index) => {
      const item = flat[index]
      if (item) onSelect(item)
    },
  })

  return (
    <Dialog
      open={open}
      onClose={onDismiss}
      fullWidth={fullWidth}
      maxWidth={maxWidth}
      aria-label={placeholder}
      sx={{ '& .MuiDialog-container': { alignItems: 'flex-start' } }}
      slotProps={{
        // The palette floats below the viewport's top edge, so its cap leaves
        // room for that offset rather than taking the centered one.
        paper: { sx: { ...scrollingPaperSx, mt: '12vh', maxHeight: '70vh' } },
        // Focus the field once the open animation finishes — inside a Dialog the
        // focus trap can drop a child's `autoFocus`, so claim it here too, so you
        // can type straight after opening (⌘K).
        transition: { onExited, onEntered: () => setFocus('query') },
      }}
    >
      {/* The search band is this dialog's header — the same band the select
          dialog puts its filters in, on the surface gutter so it lines up with
          the footer band. */}
      <DialogBand>
        <ControlledSearchField
          control={control}
          name="query"
          fullWidth
          placeholder={placeholder}
          // Instant (no debounce): the list filters in memory and Enter selects the
          // highlighted row, so a debounced query would let Enter act on a stale list.
          debounceTime={0}
          // Any query change (typing or clearing) re-homes the highlight.
          onChange={() => nav.setActive(0)}
          onKeyDown={nav.onKeyDown}
          // The field is the combobox and the list is what it controls: focus
          // never leaves here, so the highlight is only announced by pointing at
          // the active row.
          slotProps={{
            htmlInput: {
              role: 'combobox',
              'aria-autocomplete': 'list',
              'aria-controls': listId,
              'aria-expanded': flat.length > 0,
              'aria-activedescendant': nav.activeDescendant,
            },
          }}
        />
      </DialogBand>

      <DialogScrollRegion>
        {flat.length === 0 ? (
          <Box sx={(theme) => ({ py: 2, px: surfaceGutter(theme) })}>
            <Caption>{t('search.noResults')}</Caption>
          </Box>
        ) : (
          <List
            dense
            id={listId}
            role="listbox"
            // The group subheaders are sticky at the scroll region's top edge, so
            // padding above them would show as a gap once the list scrolls.
            sx={{ pt: 0 }}
          >
            {sections.map((section) => (
              <Fragment key={section.group || '__ungrouped'}>
                {section.group && <ListSubheader role="presentation">{section.group}</ListSubheader>}
                {section.items.map((item, i) => {
                  const index = section.start + i
                  return (
                    <ListItemButton
                      key={item.id}
                      {...nav.getItemProps(index)}
                      role="option"
                      aria-selected={nav.isActive(index)}
                      selected={nav.isActive(index)}
                      onClick={() => onSelect(item)}
                    >
                      {item.icon && (
                        <ListItemIcon>
                          <Icon icon={item.icon} size="sm" />
                        </ListItemIcon>
                      )}
                      <ListItemText primary={item.label} />
                    </ListItemButton>
                  )
                })}
              </Fragment>
            ))}
          </List>
        )}
      </DialogScrollRegion>

      {/* The keyboard legend closes the dialog on the same sunken band every
          other dialog's actions do — the rule above it comes with the band. */}
      <ActionFooter>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {HINT_ACTIONS.map((action) => (
            <Box key={action} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              <Shortcut displayOnly shortcut={{ key: t(`search.hints.${action}.keys`) }} />
              <Caption>{t(`search.hints.${action}.label`)}</Caption>
            </Box>
          ))}
        </Box>
      </ActionFooter>
    </Dialog>
  )
}

export default DialogSearchBody
