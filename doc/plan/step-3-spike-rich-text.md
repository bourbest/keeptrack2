# Étape 3 — Spike texte riche : Tiptap contre Quill 2

[← étape 3](step-3.md)

(2026-10-25). Prototype jetable (Vite + MUI 9, `@tiptap/react` 3.32, `react-quill-new` 3.8.3 / `quill` 2.0.3), supprimé ; ce qui sert à la sous-étape 2 est repris ici. Décision : **Tiptap** (journal de `step-3.md`).

## Résultats

Aller-retour (chargement puis relecture du HTML, deux fois) sur les contenus ci-dessous, sous vitest + jsdom, comparé par un plan du document (type de bloc, profondeur, texte, marques) ; saisie manuelle dans Chrome.

| Critère | Tiptap | Quill 2 |
|---|---|---|
| Contenus Quill 1 de la barre | Préservés, stables, avec la conversion ci-dessous | Préservés, stables, sans code |
| HTML produit | Standard (`<ul><li><p>…</p><ul>…`), retrait `ql-indent-N` gardé | `root.innerHTML` : `<ol><li data-list="bullet"><span class="ql-ui">` (CSS Quill requis) ; `getSemanticHTML` (valeur de `react-quill-new`) : chaque espace en `&nbsp;`, vu en saisie réelle |
| Vide `<p><br></p>` | `isEmpty` = faux → tester `getText().trim()` | Vide |
| Hors barre (`h1`, `blockquote`, couleur, taille) | Perdus (texte gardé) | Perdus (formats limités à la barre) |
| Lien `javascript:` | Lien retiré | `about:blank` |
| Poids gzip (chunk paresseux) | ~130 kB | ~61 kB + 3,7 kB CSS |
| Maintenance | Active (3.32 le 2026-10-13) | `quill` sans version depuis janvier 2025 |

## Contenus de test (HTML Quill 1.3)

À reprendre dans les tests vitest d'aller-retour.

```ts
export const quillFixtures: { name: string; html: string }[] = [
  {
    name: 'inline',
    html: '<p>Texte <strong>gras</strong>, <em>italique</em>, <u>souligné</u>, <s>barré</s> et <strong><em>gras italique</em></strong>.</p>',
  },
  {
    name: 'ul imbriquée',
    html: '<ul><li>Un</li><li class="ql-indent-1">Un.a</li><li class="ql-indent-2">Un.a.i</li><li class="ql-indent-1">Un.b</li><li>Deux</li></ul>',
  },
  { name: 'ol imbriquée', html: '<ol><li>Premier</li><li class="ql-indent-1">Sous-point</li><li>Second</li></ol>' },
  { name: 'ol puis ul', html: '<ol><li>Étape</li></ol><ul><li>Puce</li></ul>' },
  {
    name: 'paragraphe en retrait',
    html: '<p>Normal</p><p class="ql-indent-1">Retrait 1</p><p class="ql-indent-3">Retrait 3</p>',
  },
  {
    name: 'lien',
    html: '<p>Voir <a href="https://example.org/a?b=1" rel="noopener noreferrer" target="_blank">le site</a>.</p>',
  },
  { name: 'lignes vides', html: '<p>Avant</p><p><br></p><p><br></p><p>Après</p>' },
  { name: 'vide', html: '<p><br></p>' },
  {
    name: 'hors barre (collé)',
    html: '<h1>Titre collé</h1><p><span style="color: rgb(230, 0, 0);">rouge</span> <span class="ql-size-large">grand</span></p><blockquote>citation</blockquote>',
  },
  { name: 'XSS', html: '<p>ok<img src=x onerror="alert(1)"></p><p><a href="javascript:alert(2)">js</a></p>' },
]
```

Sorties Tiptap attendues (extraits) :

- `ul imbriquée` → `<ul><li><p>Un</p><ul><li><p>Un.a</p><ul><li><p>Un.a.i</p></li></ul></li><li><p>Un.b</p></li></ul></li><li><p>Deux</p></li></ul>`
- `paragraphe en retrait` → inchangé
- `lignes vides`, `vide` → inchangés
- `XSS` → `<p>ok</p><p>js</p>`

## Extensions et conversion (prototype)

```ts
import { Extension } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'

const MAX_INDENT = 8

/** Quill's paragraph indent, kept as its `ql-indent-N` class so stored HTML stays the same shape. */
export const ParagraphIndent = Extension.create({
  name: 'paragraphIndent',
  addGlobalAttributes: () => [
    {
      types: ['paragraph'],
      attributes: {
        indent: {
          default: 0,
          parseHTML: (el) => Number(/ql-indent-(\d+)/.exec(el.className)?.[1] ?? 0),
          renderHTML: (attrs) => (attrs.indent ? { class: `ql-indent-${attrs.indent}` } : {}),
        },
      },
    },
  ],
  addKeyboardShortcuts() {
    const shift = (delta: number) => () => {
      const { editor } = this
      if (editor.isActive('listItem'))
        return delta > 0 ? editor.commands.sinkListItem('listItem') : editor.commands.liftListItem('listItem')
      const indent = Math.min(MAX_INDENT, Math.max(0, (editor.getAttributes('paragraph').indent ?? 0) + delta))
      return editor.commands.updateAttributes('paragraph', { indent })
    }
    return { Tab: shift(1), 'Shift-Tab': shift(-1) }
  },
})

export const extensions = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'] },
  }),
  ParagraphIndent,
]

/**
 * Quill 1 stores nested lists flat (`<li class="ql-indent-2">`); ProseMirror needs real nesting. Rebuilds nested
 * `ul`/`ol` from the indent classes; everything else passes through.
 */
export const fromQuillHtml = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.body.querySelectorAll(':scope > ul, :scope > ol').forEach((list) => {
    const root = doc.createElement(list.tagName)
    const stack: { list: Element; lastItem: Element | null }[] = [{ list: root, lastItem: null }]
    for (const li of Array.from(list.children)) {
      const level = Number(/ql-indent-(\d+)/.exec(li.className)?.[1] ?? 0)
      li.classList.forEach((c) => c.startsWith('ql-indent-') && li.classList.remove(c))
      if (!li.className) li.removeAttribute('class')
      while (stack.length - 1 > level) stack.pop()
      while (stack.length - 1 < level) {
        const parent = stack[stack.length - 1]
        const host = parent.lastItem ?? parent.list.appendChild(doc.createElement('li'))
        const sub = host.appendChild(doc.createElement(list.tagName))
        stack.push({ list: sub, lastItem: null })
      }
      const top = stack[stack.length - 1]
      top.list.appendChild(li)
      top.lastItem = li
    }
    list.replaceWith(root)
  })
  return doc.body.innerHTML
}
```

Notes pour l'intégration :

- `classList.forEach` en retirant pendant le parcours saute une classe sur deux s'il y en a plusieurs `ql-indent-*` (cas absent de Quill) : itérer sur une copie.
- Barre du prototype : gras, italique, souligné, barré, liste ordonnée / à puces, retrait / désindentation (`sinkListItem` / `liftListItem`), lien (`window.prompt` provisoire, à remplacer par un dialogue), effacer (`unsetAllMarks().clearNodes()`) ; `onMouseDown` + `preventDefault` sur les boutons pour garder la sélection ; état actif par `useEditorState`.
- Champ : cadre MUI (`FormControl`, `FormLabel`, bordure et anneau `:focus-within`, `FormHelperText`), `minHeight` sur `.tiptap`, styles de retrait `& .ql-indent-N { pl: N * 3em }` partagés avec `TemplateView`.
- Accessibilité : `editorProps.attributes` = `role="textbox"`, `aria-multiline`, `aria-label` ; barre `role="toolbar"`, boutons `aria-pressed`.
