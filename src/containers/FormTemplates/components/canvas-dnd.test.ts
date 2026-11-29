import { beforeEach, describe, expect, it, vi } from 'vitest'

type Fn = (...args: never[]) => unknown
type Config = Record<string, Fn> & { element?: unknown; dragHandle?: unknown }
interface Effect {
  run: () => unknown
  deps: unknown[]
}

const h = vi.hoisted(() => ({
  effects: [] as { run: () => unknown; deps: unknown[] }[],
  setters: [] as ReturnType<typeof vi.fn>[],
  draggable: vi.fn(),
  dropTarget: vi.fn(),
  monitor: vi.fn(),
  autoScroll: vi.fn(),
  autoScrollWindow: vi.fn(),
  attach: vi.fn(),
  extract: vi.fn(),
}))

vi.mock('react', () => ({
  useEffect: (run: () => unknown, deps: unknown[]) => void h.effects.push({ run, deps }),
  useState: (initial: unknown) => {
    const setter = vi.fn()
    h.setters.push(setter)
    return [initial, setter]
  },
}))
vi.mock('@atlaskit/pragmatic-drag-and-drop/combine', () => ({
  combine: (...cleanups: unknown[]) => ({ combined: cleanups }),
}))
vi.mock('@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter', () => ({
  draggable: h.draggable,
  dropTargetForElements: h.dropTarget,
  monitorForElements: h.monitor,
}))
vi.mock('@atlaskit/pragmatic-drag-and-drop-auto-scroll/element', () => ({
  autoScrollForElements: h.autoScroll,
  autoScrollWindowForElements: h.autoScrollWindow,
}))
vi.mock('@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge', () => ({
  attachClosestEdge: h.attach,
}))
vi.mock('@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge', () => ({
  extractClosestEdge: h.extract,
}))

const { useCanvasAutoScroll, useCanvasDropMonitor, useFieldDnd, usePaletteDraggable, useSectionDnd } =
  await import('./canvas-dnd')

const element = { id: 'element' } as unknown as HTMLElement
const handle = { id: 'handle' } as unknown as HTMLElement
const ref = <T>(current: T) => ({ current }) as { current: T | null }

const lastEffect = (): Effect => h.effects[h.effects.length - 1]
const cfg = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls[mock.mock.calls.length - 1][0] as Config
const call = <R = unknown>(fn: Fn | undefined, ...args: unknown[]) => (fn as unknown as (...a: unknown[]) => R)(...args)

beforeEach(() => {
  h.effects.length = 0
  h.setters.length = 0
  for (const mock of [h.draggable, h.dropTarget, h.monitor, h.autoScroll, h.autoScrollWindow, h.attach, h.extract]) {
    mock.mockReset()
  }
  h.draggable.mockReturnValue('draggable-cleanup')
  h.dropTarget.mockReturnValue('drop-target-cleanup')
  h.monitor.mockReturnValue('monitor-cleanup')
  h.autoScroll.mockReturnValue('scroll-cleanup')
  h.autoScrollWindow.mockReturnValue('window-scroll-cleanup')
  h.attach.mockImplementation((data: object, options: object) => ({ ...data, attached: options }))
  h.extract.mockImplementation((data: { edge?: string }) => data.edge ?? null)
})

describe('usePaletteDraggable', () => {
  it('makes the tile draggable, carrying its control type', () => {
    usePaletteDraggable(ref(element), 'input')
    const result = lastEffect().run()
    expect(result).toBe('draggable-cleanup')
    expect(cfg(h.draggable).element).toBe(element)
    expect(call(cfg(h.draggable).getInitialData)).toEqual({ source: { kind: 'palette', controlType: 'input' } })
  })

  it('does nothing without an element', () => {
    usePaletteDraggable(ref(null), 'input')
    expect(lastEffect().run()).toBeUndefined()
    expect(h.draggable).not.toHaveBeenCalled()
  })

  it('subscribes again when the ref or the control type changes', () => {
    const r = ref(element)
    usePaletteDraggable(r, 'input')
    expect(lastEffect().deps).toEqual([r, 'input'])
  })
})

describe('useFieldDnd', () => {
  const options = { fieldId: 'f1', gridId: 'g1', columnCount: 1, canDrag: true }
  function useSetup(overrides: Partial<typeof options> = {}, current: HTMLElement | null = element) {
    const state = useFieldDnd(ref(current), { ...options, ...overrides })
    const cleanup = lastEffect().run() as { combined: unknown[] } | undefined
    const [setEdge, setIsDragging] = h.setters
    return { state, cleanup, setEdge, setIsDragging }
  }

  it('starts without edge nor drag', () => {
    expect(useSetup().state).toEqual({ edge: null, isDragging: false })
  })

  it('does nothing without an element', () => {
    const { cleanup } = useSetup({}, null)
    expect(cleanup).toBeUndefined()
    expect(h.draggable).not.toHaveBeenCalled()
    expect(h.dropTarget).not.toHaveBeenCalled()
  })

  it('drags the field, tracking the drag state', () => {
    const { cleanup, setIsDragging } = useSetup()
    expect(cleanup?.combined).toEqual(['draggable-cleanup', 'drop-target-cleanup'])
    const config = cfg(h.draggable)
    expect(config.element).toBe(element)
    expect(call(config.getInitialData)).toEqual({ source: { kind: 'field', fieldId: 'f1' } })
    call(config.onDragStart)
    expect(setIsDragging).toHaveBeenLastCalledWith(true)
    call(config.onDrop)
    expect(setIsDragging).toHaveBeenLastCalledWith(false)
  })

  it('is only a drop target when it cannot be dragged', () => {
    const { cleanup } = useSetup({ canDrag: false })
    expect(h.draggable).not.toHaveBeenCalled()
    expect(cleanup?.combined).toEqual(['drop-target-cleanup'])
  })

  it('accepts palette tiles and fields, itself included, nothing else', () => {
    useSetup()
    const { canDrop } = cfg(h.dropTarget)
    const can = (data: object) => call(canDrop, { source: { data } })
    expect(can({ source: { kind: 'palette', controlType: 'input' } })).toBe(true)
    expect(can({ source: { kind: 'field', fieldId: 'f1' } })).toBe(true)
    expect(can({ source: { kind: 'field', fieldId: 'other' } })).toBe(true)
    expect(can({ source: { kind: 'section', gridId: 'g1' } })).toBe(false)
    expect(can({})).toBe(false)
  })

  it('attaches its target and the edges of its layout', () => {
    useSetup()
    const input = { clientX: 1 }
    const data = call<{ target: unknown; attached: unknown }>(cfg(h.dropTarget).getData, { input, element })
    expect(data.target).toEqual({ kind: 'field', fieldId: 'f1', gridId: 'g1' })
    expect(data.attached).toEqual({ input, element, allowedEdges: ['top', 'bottom'] })
  })

  it('allows left and right in several columns', () => {
    useSetup({ columnCount: 2 })
    const data = call<{ attached: { allowedEdges: string[] } }>(cfg(h.dropTarget).getData, { input: {}, element })
    expect(data.attached.allowedEdges).toEqual(['left', 'right'])
  })

  it('shows the closest edge for another field or a tile, none for itself', () => {
    const { setEdge } = useSetup()
    const { onDrag } = cfg(h.dropTarget)
    const self = { data: { edge: 'bottom' } }
    call(onDrag, { self, source: { data: { source: { kind: 'field', fieldId: 'other' } } } })
    expect(setEdge).toHaveBeenLastCalledWith('bottom')
    call(onDrag, { self, source: { data: { source: { kind: 'palette', controlType: 'input' } } } })
    expect(setEdge).toHaveBeenLastCalledWith('bottom')
    call(onDrag, { self, source: { data: {} } })
    expect(setEdge).toHaveBeenLastCalledWith('bottom')
    call(onDrag, { self, source: { data: { source: { kind: 'section', gridId: 'f1' } } } })
    expect(setEdge).toHaveBeenLastCalledWith('bottom')
    call(onDrag, { self, source: { data: { source: { kind: 'field', fieldId: 'f1' } } } })
    expect(setEdge).toHaveBeenLastCalledWith(null)
  })

  it('clears the edge when the drag leaves or ends', () => {
    const { setEdge } = useSetup()
    setEdge.mockClear()
    call(cfg(h.dropTarget).onDragLeave)
    expect(setEdge).toHaveBeenCalledTimes(1)
    expect(setEdge).toHaveBeenLastCalledWith(null)
    call(cfg(h.dropTarget).onDrop)
    expect(setEdge).toHaveBeenCalledTimes(2)
    expect(setEdge).toHaveBeenLastCalledWith(null)
  })

  it('drops on the element it is attached to', () => {
    useSetup()
    expect(cfg(h.dropTarget).element).toBe(element)
  })

  it('subscribes again when one of its inputs changes', () => {
    const r = ref(element)
    useFieldDnd(r, options)
    expect(lastEffect().deps).toEqual([r, 'f1', 'g1', 1, true])
  })
})

describe('useSectionDnd', () => {
  function useSetup(current: HTMLElement | null = element, handleElement: HTMLElement | null = handle) {
    const state = useSectionDnd(ref(current), ref(handleElement), 'g1')
    const cleanup = lastEffect().run() as { combined: unknown[] } | undefined
    const [setEdge, setIsOverEnd, setIsDragging] = h.setters
    return { state, cleanup, setEdge, setIsOverEnd, setIsDragging }
  }
  const dragOf = (source?: object) => ({ data: source ? { source } : {} })

  it('starts without edge, over end nor drag', () => {
    expect(useSetup().state).toEqual({ edge: null, isOverEnd: false, isDragging: false })
  })

  it.each([
    ['element', null, handle],
    ['handle', element, null],
    ['both', null, null],
  ])('does nothing without its %s', (_name, current, handleElement) => {
    const { cleanup } = useSetup(current, handleElement)
    expect(cleanup).toBeUndefined()
    expect(h.draggable).not.toHaveBeenCalled()
    expect(h.dropTarget).not.toHaveBeenCalled()
  })

  it('is dragged by its handle, tracking the drag state', () => {
    const { cleanup, setIsDragging } = useSetup()
    expect(cleanup?.combined).toEqual(['draggable-cleanup', 'drop-target-cleanup'])
    const config = cfg(h.draggable)
    expect(config.element).toBe(element)
    expect(config.dragHandle).toBe(handle)
    expect(call(config.getInitialData)).toEqual({ source: { kind: 'section', gridId: 'g1' } })
    call(config.onDragStart)
    expect(setIsDragging).toHaveBeenLastCalledWith(true)
    call(config.onDrop)
    expect(setIsDragging).toHaveBeenLastCalledWith(false)
  })

  it('accepts any canvas drag, nothing else', () => {
    useSetup()
    const { canDrop } = cfg(h.dropTarget)
    expect(cfg(h.dropTarget).element).toBe(element)
    expect(call(canDrop, { source: dragOf({ kind: 'palette', controlType: 'input' }) })).toBe(true)
    expect(call(canDrop, { source: dragOf({ kind: 'field', fieldId: 'f' }) })).toBe(true)
    expect(call(canDrop, { source: dragOf({ kind: 'section', gridId: 'g' }) })).toBe(true)
    expect(call(canDrop, { source: dragOf() })).toBe(false)
  })

  it('attaches its target and the top and bottom edges', () => {
    useSetup()
    const input = { clientY: 1 }
    const data = call<{ target: unknown; attached: unknown }>(cfg(h.dropTarget).getData, { input, element })
    expect(data.target).toEqual({ kind: 'section', gridId: 'g1' })
    expect(data.attached).toEqual({ input, element, allowedEdges: ['top', 'bottom'] })
  })

  it('shows the closest edge for another section', () => {
    const { setEdge, setIsOverEnd } = useSetup()
    call(cfg(h.dropTarget).onDrag, {
      self: { data: { edge: 'top' } },
      source: dragOf({ kind: 'section', gridId: 'g2' }),
      location: { current: { dropTargets: [] } },
    })
    expect(setEdge).toHaveBeenLastCalledWith('top')
    expect(setIsOverEnd).toHaveBeenLastCalledWith(false)
  })

  it('shows no edge for itself', () => {
    const { setEdge, setIsOverEnd } = useSetup()
    call(cfg(h.dropTarget).onDrag, {
      self: { data: { edge: 'top' } },
      source: dragOf({ kind: 'section', gridId: 'g1' }),
      location: { current: { dropTargets: [] } },
    })
    expect(setEdge).toHaveBeenLastCalledWith(null)
    expect(setIsOverEnd).toHaveBeenLastCalledWith(false)
  })

  it('marks the end when a field is over the section itself, not over one of its fields', () => {
    const { setEdge, setIsOverEnd } = useSetup()
    const { onDrag } = cfg(h.dropTarget)
    const self = { data: { edge: 'top' }, element }
    const source = dragOf({ kind: 'field', fieldId: 'f' })
    call(onDrag, { self, source, location: { current: { dropTargets: [{ element }] } } })
    expect(setEdge).toHaveBeenLastCalledWith(null)
    expect(setIsOverEnd).toHaveBeenLastCalledWith(true)
    call(onDrag, { self, source, location: { current: { dropTargets: [{ element: { id: 'field' } }, { element }] } } })
    expect(setIsOverEnd).toHaveBeenLastCalledWith(false)
    call(onDrag, { self, source, location: { current: { dropTargets: [] } } })
    expect(setIsOverEnd).toHaveBeenLastCalledWith(false)
  })

  it('marks the end for a palette tile too', () => {
    const { setEdge, setIsOverEnd } = useSetup()
    call(cfg(h.dropTarget).onDrag, {
      self: { data: { edge: 'top' }, element },
      source: dragOf({ kind: 'palette', controlType: 'input' }),
      location: { current: { dropTargets: [{ element }] } },
    })
    expect(setEdge).toHaveBeenLastCalledWith(null)
    expect(setIsOverEnd).toHaveBeenLastCalledWith(true)
  })

  it('treats a drag without source as a field drag', () => {
    const { setIsOverEnd } = useSetup()
    call(cfg(h.dropTarget).onDrag, {
      self: { data: {}, element },
      source: dragOf(),
      location: { current: { dropTargets: [{ element }] } },
    })
    expect(setIsOverEnd).toHaveBeenLastCalledWith(true)
  })

  it.each(['onDragLeave', 'onDrop'])('resets the edge and the end on %s', (name) => {
    const { setEdge, setIsOverEnd } = useSetup()
    setEdge.mockClear()
    setIsOverEnd.mockClear()
    call(cfg(h.dropTarget)[name])
    expect(setEdge).toHaveBeenCalledTimes(1)
    expect(setEdge).toHaveBeenLastCalledWith(null)
    expect(setIsOverEnd).toHaveBeenCalledTimes(1)
    expect(setIsOverEnd).toHaveBeenLastCalledWith(false)
  })

  it('subscribes again when one of its inputs changes', () => {
    const r = ref(element)
    const hr = ref(handle)
    useSectionDnd(r, hr, 'g1')
    expect(lastEffect().deps).toEqual([r, hr, 'g1'])
  })
})

describe('useCanvasDropMonitor', () => {
  function useSetup() {
    const onDrop = vi.fn()
    useCanvasDropMonitor(onDrop)
    const result = lastEffect().run()
    return { onDrop, result, config: cfg(h.monitor), deps: lastEffect().deps }
  }
  const dragged = { kind: 'field', fieldId: 'f' }
  const target = { kind: 'section', gridId: 'g' }

  it('monitors the drags of the canvas only', () => {
    const { config, result } = useSetup()
    expect(result).toBe('monitor-cleanup')
    expect(call(config.canMonitor, { source: { data: { source: dragged } } })).toBe(true)
    expect(call(config.canMonitor, { source: { data: {} } })).toBe(false)
  })

  it('applies the drop on the innermost target, with its edge', () => {
    const { config, onDrop } = useSetup()
    call(config.onDrop, {
      source: { data: { source: dragged } },
      location: { current: { dropTargets: [{ data: { target, edge: 'top' } }, { data: { target: { kind: 'x' } } }] } },
    })
    expect(onDrop).toHaveBeenCalledTimes(1)
    expect(onDrop).toHaveBeenCalledWith(dragged, target, 'top')
  })

  it('applies nothing outside a target', () => {
    const { config, onDrop } = useSetup()
    call(config.onDrop, { source: { data: { source: dragged } }, location: { current: { dropTargets: [] } } })
    expect(onDrop).not.toHaveBeenCalled()
  })

  it('applies nothing without a source or a target in the data', () => {
    const { config, onDrop } = useSetup()
    const location = { current: { dropTargets: [{ data: { target } }] } }
    call(config.onDrop, { source: { data: {} }, location })
    expect(onDrop).not.toHaveBeenCalled()
    call(config.onDrop, {
      source: { data: { source: dragged } },
      location: { current: { dropTargets: [{ data: {} }] } },
    })
    expect(onDrop).not.toHaveBeenCalled()
  })

  it('subscribes again when the handler changes', () => {
    const { onDrop, deps } = useSetup()
    expect(deps).toEqual([onDrop])
  })
})

describe('useCanvasAutoScroll', () => {
  it('scrolls the canvas when it scrolls on its own', () => {
    useCanvasAutoScroll(element, true)
    expect(lastEffect().run()).toBe('scroll-cleanup')
    expect(h.autoScroll).toHaveBeenCalledWith({ element })
    expect(h.autoScrollWindow).not.toHaveBeenCalled()
  })

  it('scrolls the window otherwise', () => {
    useCanvasAutoScroll(element, false)
    expect(lastEffect().run()).toBe('window-scroll-cleanup')
    expect(h.autoScroll).not.toHaveBeenCalled()
  })

  it('does nothing without an element', () => {
    useCanvasAutoScroll(null, true)
    expect(lastEffect().run()).toBeUndefined()
    expect(h.autoScroll).not.toHaveBeenCalled()
    expect(h.autoScrollWindow).not.toHaveBeenCalled()
  })

  it('subscribes again when the element or the mode changes', () => {
    useCanvasAutoScroll(element, true)
    expect(lastEffect().deps).toEqual([element, true])
  })
})
