import type { ReactNode } from 'react';
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { Collapse } from '@rbx/ui';

/** Expands a category by its tree item id. Set by a menu whose collapsed items are searchable. */
export const RevealCategoryContext = createContext<((itemId: string) => void) | undefined>(
  undefined,
);

/** The tree item id of the category whose sub-items the enclosing group holds. */
export const CategoryItemIdContext = createContext<string | undefined>(undefined);

export interface LeftNavigationSearchableGroupProps {
  in?: boolean;
  className?: string;
  role?: string;
  children?: ReactNode;
}

/**
 * A category's group of sub-items that stays in the page while the category is collapsed, so the
 * browser's find in page (Ctrl/Cmd+F) can match its items. Once collapsed, it's
 * `hidden="until-found"`: hidden like `hidden`, but searchable. When find matches inside it, the
 * browser un-hides it and fires `beforematch`, and the category expands before the browser scrolls
 * to the match.
 *
 * Takes the place of the tree's default group, which unmounts its items while collapsed. It
 * animates like that group when a category is clicked open or closed, and opens without animating
 * for find, so the match is laid out when the browser scrolls to it. Browsers without `until-found`
 * treat it as `hidden`, which is no worse than unmounted.
 */
const LeftNavigationSearchableGroup = ({
  in: isExpanded = false,
  className,
  role,
  children,
}: LeftNavigationSearchableGroupProps) => {
  const revealCategory = useContext(RevealCategoryContext);
  const categoryItemId = useContext(CategoryItemIdContext);
  const groupRef = useRef<HTMLUListElement>(null);
  // Whether the collapse has finished; until then the closing animation still shows the items.
  const [isClosed, setIsClosed] = useState(!isExpanded);
  const [isRevealing, setIsRevealing] = useState(false);
  const isHidden = !isExpanded && isClosed;

  // React only renders `hidden` as a boolean, so `until-found` is set on the element. Server
  // rendered markup and the first paint get plain `hidden` from the JSX below, so a collapsed
  // group never shows.
  useLayoutEffect(() => {
    if (isHidden) {
      groupRef.current?.setAttribute('hidden', 'until-found');
    }
  }, [isHidden]);

  // Expand synchronously and without animating: the browser scrolls to the match as soon as this
  // returns, and fires the next `beforematch` (for a nested category) right after.
  const handleBeforeMatch = useEffectEvent(() => {
    if (revealCategory && categoryItemId) {
      flushSync(() => {
        setIsRevealing(true);
        revealCategory(categoryItemId);
      });
    }
  });

  useEffect(() => {
    const group = groupRef.current;
    if (!group) {
      return undefined;
    }
    // `beforematch` bubbles, and a nested category's group fires its own. Without this check, an
    // already open ancestor would think it's being revealed and skip its next animation.
    const listener = (event: Event) => {
      if (event.target === group) {
        handleBeforeMatch();
      }
    };
    group.addEventListener('beforematch', listener);
    return () => group.removeEventListener('beforematch', listener);
  }, []);

  return (
    <Collapse
      ref={groupRef}
      in={isExpanded}
      component='ul'
      role={role}
      className={className}
      timeout={isRevealing ? 0 : undefined}
      onEnter={() => setIsClosed(false)}
      onEntered={() => setIsRevealing(false)}
      onExited={() => setIsClosed(true)}
      hidden={isHidden}
      // Collapse hides its closed content with `visibility: hidden`, which find in page skips.
      // `hidden` hides it instead.
      style={{ visibility: 'visible' }}>
      {children}
    </Collapse>
  );
};

export default LeftNavigationSearchableGroup;
