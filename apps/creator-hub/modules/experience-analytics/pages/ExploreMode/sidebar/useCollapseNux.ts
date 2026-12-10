'use memo';

import { useCallback, useEffect } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';

/** Auto-dismiss the NUX tooltip after this many milliseconds */
const COLLAPSE_NUX_AUTO_DISMISS_MS = 3000;

type CollapseNuxResult = {
  isSidebarCollapsed: boolean;
  showCollapseNux: boolean;
  handleCollapseSidebar: () => void;
  handleExpandSidebar: () => void;
};

export const useExploreModeSidebarCollapsed = () =>
  useLocalStorage('exploreModeSidebarCollapsed', false);

const useCollapseNux = (): CollapseNuxResult => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useExploreModeSidebarCollapsed();
  const [hasSeenCollapseNux, setHasSeenCollapseNux] = useLocalStorage(
    'exploreModeSidebarCollapseNuxSeen',
    false,
  );
  const showCollapseNux = isSidebarCollapsed && !hasSeenCollapseNux;

  useEffect(() => {
    if (!showCollapseNux) {
      return undefined;
    }
    const timeout = setTimeout(() => {
      setHasSeenCollapseNux(true);
    }, COLLAPSE_NUX_AUTO_DISMISS_MS);
    return () => clearTimeout(timeout);
  }, [showCollapseNux, setHasSeenCollapseNux]);

  const handleCollapseSidebar = useCallback(() => {
    setIsSidebarCollapsed(true);
  }, [setIsSidebarCollapsed]);

  const handleExpandSidebar = useCallback(() => {
    setIsSidebarCollapsed(false);
    if (!hasSeenCollapseNux) {
      setHasSeenCollapseNux(true);
    }
  }, [hasSeenCollapseNux, setHasSeenCollapseNux, setIsSidebarCollapsed]);

  return { isSidebarCollapsed, showCollapseNux, handleCollapseSidebar, handleExpandSidebar };
};

export default useCollapseNux;
