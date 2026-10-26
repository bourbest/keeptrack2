# MUI components

**When to read:** rendering a link with an MUI component, writing a component that wraps an MUI button, or styling a page for print.

## Rules

- Links use `href` on the MUI component (`Button`, `IconButton`, `ListItemButton`, `Tab`, `Link`). The theme registers `LinkComponent` (`src/theme/LinkComponent.tsx`), which renders a router `Link`. External URLs (`https:`, `mailto:`…) and rendering outside the router (the last-resort error page) fall back to a plain `<a>`.
- Never `component={RouterLink}` / `component={NavLink}` on MUI components. Mark the current item with `selected` and `aria-current="page"`.
- A wrapper around an MUI button (e.g. `TooltipIconButton`) keeps both the button and the `href` overloads:
  - wrapper-only props selected with `Pick<TooltipProps, …>` (not `Omit`, which drags in `div` handlers);
  - a public `XTypeMap` built on the base `TypeMap`, and `XProps` built on the base `Props`;
  - `ref` received as a prop (React 19), typed `HTMLElement` since the node can be an `<a>`; no `forwardRef`;
  - wrapper-only props destructured by name so none reaches the DOM;
  - `<span>` around a disabled button so its tooltip still shows;
  - `displayName`, then the export cast `as unknown as ExtendButtonBase<XTypeMap>`.
- Router state rides on the link: `<Button href={…} state={fromHere}>` (`state` is declared on `ButtonBase` and `Link` in `LinkComponent.tsx`, dropped for external URLs).
- One component per file, imported directly. No barrel `index.ts`.

### Print

- The browser prints the page (its menu, or a button calling `window.print()` once the data is loaded); no PDF library.
- Already global, nothing to repeat in a page: the shell (`AppBar`, `Drawer`, the `main`'s `Toolbar` spacer) and `PageContainer`'s actions are hidden (`displayPrint: 'none'`), `PageContainer` drops its padding and width cap; the light scheme is forced (`src/theme/print-color-scheme.ts`: its CSS variables re-applied to `:root.dark` under `@media print`, the chosen mode is untouched); the engine's grids (`TemplateGrids`) keep their columns.
- A Letter page (≈ 720 px) is below `md`: a grid that must stay in columns on paper sets its width under `'@media print'`, computed like the grid's (`calc((100% - spacing) / columns)`).
- A block that must not be split (a note, a document): `breakInside: 'avoid'` on a **block** box. A forced page break: `breakBefore: 'page'`. Neither works between flex or grid items (`Stack`, `Grid`): wrap the list in plain `Box`es with a margin.
- Anything interactive that has no meaning on paper (buttons, notification chips, links' actions) is left out by a `readOnly` / `print` prop on the component, not hidden with CSS alone, when the same component also renders on screen.

## Example

```tsx
<Button variant="contained" href={clientPaths.edit(client.id)}>
  {t('common.edit')}
</Button>

<ListItemButton href={to} selected={selected} aria-current={selected ? 'page' : undefined}>
  …
</ListItemButton>
```

## Avoid

- `const MyButton: FC<IconButtonProps> = …`: `href` no longer type-checks.
- `as any` on the export.
- `<Button onClick={() => navigate(path)}>` for a plain link: it loses middle-click and "open in new tab".

## Source

Adapted from `react-mui-button-wrappers` (continuousai catalog). Deviations (`ref` as a prop, no barrel): see `doc/plan/step-0.6.md` (journal). The wrapper typing without `forwardRef` under MUI 9 is to be checked by a mini-spike with the first wrapper (step 4).
