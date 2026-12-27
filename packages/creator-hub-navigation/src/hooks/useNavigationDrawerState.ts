import { useCallback, useState } from 'react';
import { usePathname } from 'next/navigation';

export type NavigationDrawerState = {
  homeDrawerOpen: boolean;
  toggleHomeDrawerOpen: (open: boolean) => void;
  productNavigationDrawerOpen: boolean;
  toggleProductNavigationDrawer: (open: boolean) => void;
};

export const defaultNavigationDrawerState: NavigationDrawerState = {
  homeDrawerOpen: false,
  toggleHomeDrawerOpen: () => {
    throw new Error('Not implemented');
  },
  productNavigationDrawerOpen: false,
  toggleProductNavigationDrawer: () => {
    throw new Error('Not implemented');
  },
};

type OpenDrawersState = { home: boolean; product: boolean; pathname: string | null };

export default function useNavigationDrawerState(): NavigationDrawerState {
  // Drawers belong to the page they were opened on, so following a link inside one closes it.
  const pathname = usePathname();
  const [drawers, setDrawers] = useState<OpenDrawersState>({
    home: false,
    product: false,
    pathname,
  });
  const isOnOpenedPage = drawers.pathname === pathname;

  const toggleDrawer = useCallback(
    (drawer: 'home' | 'product', open: boolean) => {
      setDrawers((previous) => {
        if (!open) {
          // Closing either drawer closes both.
          return previous.home || previous.product
            ? { home: false, product: false, pathname }
            : previous;
        }
        // Flags left over from another page must not reopen with this one.
        const base =
          previous.pathname === pathname ? previous : { home: false, product: false, pathname };
        return base === previous && previous[drawer] ? previous : { ...base, [drawer]: true };
      });
    },
    [pathname],
  );
  const toggleHomeDrawerOpen = useCallback(
    (open: boolean) => toggleDrawer('home', open),
    [toggleDrawer],
  );
  const toggleProductNavigationDrawer = useCallback(
    (open: boolean) => toggleDrawer('product', open),
    [toggleDrawer],
  );

  return {
    homeDrawerOpen: isOnOpenedPage && drawers.home,
    toggleHomeDrawerOpen,
    productNavigationDrawerOpen: isOnOpenedPage && drawers.product,
    toggleProductNavigationDrawer,
  };
}
