const QUILL_INDENT = /^ql-indent-(\d+)$/

const indentOf = (element: Element) =>
  Number(
    Array.from(element.classList)
      .find((c) => QUILL_INDENT.test(c))
      ?.replace('ql-indent-', '') ?? 0,
  )

/**
 * Quill 1 stores nested lists flat (`<li class="ql-indent-2">`); ProseMirror and plain HTML need real nesting. Rebuilds
 * nested `ul` / `ol` from the indent classes; everything else, paragraph indents included, passes through.
 */
export const fromQuillHtml = (html: string) => {
  if (!html.includes('ql-indent-')) return html
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.body.querySelectorAll(':scope > ul, :scope > ol').forEach((list) => {
    const root = doc.createElement(list.tagName)
    const stack: { list: Element; lastItem: Element | null }[] = [{ list: root, lastItem: null }]
    for (const item of Array.from(list.children)) {
      const level = indentOf(item)
      for (const c of Array.from(item.classList)) if (QUILL_INDENT.test(c)) item.classList.remove(c)
      if (!item.classList.length) item.removeAttribute('class')
      while (stack.length - 1 > level) stack.pop()
      while (stack.length - 1 < level) {
        const parent = stack[stack.length - 1]
        const host = parent.lastItem ?? parent.list.appendChild(doc.createElement('li'))
        stack.push({ list: host.appendChild(doc.createElement(list.tagName)), lastItem: null })
      }
      const top = stack[stack.length - 1]
      top.list.appendChild(item)
      top.lastItem = item
    }
    list.replaceWith(root)
  })
  return doc.body.innerHTML
}
