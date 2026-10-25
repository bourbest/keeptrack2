import { Children, cloneElement, isValidElement, type ReactNode } from 'react'
import Appear from './Appear'

export interface StaggerProps {
  children: ReactNode
  /** Delay step between consecutive items, in ms. Default `70`. */
  step?: number
  /** Delay before the first item, in ms. Default `0`. */
  initialDelay?: number
}

/**
 * Staggered entrance for a list or grid: wraps each child in an {@link Appear}
 * with an incrementing delay so the items fade-rise in sequence — no per-item
 * delay math. Renders a fragment, so each wrapped child stays a *direct* child of
 * your grid/stack container:
 *
 * @example
 * <NavGrid>
 *   <Stagger>
 *     {cards.map((c) => <NavigationCard key={c.to} {...c} />)}
 *   </Stagger>
 * </NavGrid>
 */
const Stagger = ({ children, step = 70, initialDelay = 0 }: StaggerProps) => (
  <>
    {Children.map(children, (child, i) =>
      isValidElement(child) ? (
        // Preserve the child's own key on the Appear wrapper so lists reconcile.
        <Appear key={child.key ?? i} delay={initialDelay + i * step}>
          {cloneElement(child)}
        </Appear>
      ) : (
        child
      ),
    )}
  </>
)

Stagger.displayName = 'Stagger'

export default Stagger
