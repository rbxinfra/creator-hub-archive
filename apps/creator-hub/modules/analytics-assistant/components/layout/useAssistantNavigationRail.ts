import { useEffect, useRef } from 'react';
import { useRailContext } from '@rbx/creator-hub-navigation';

const useAssistantNavigationRail = (preserveNavigationRail: boolean, enabled = true) => {
  const { primaryRailOpen, setPrimaryRailOpen, drawerVariant } = useRailContext();
  const initialRailOpenRef = useRef(primaryRailOpen);
  const shouldOpenNavigationRail = preserveNavigationRail && drawerVariant === 'persistent';

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const initialRailOpen = initialRailOpenRef.current;
    setPrimaryRailOpen(shouldOpenNavigationRail);
    return () => {
      setPrimaryRailOpen(initialRailOpen);
    };
  }, [enabled, setPrimaryRailOpen, shouldOpenNavigationRail]);
};

export default useAssistantNavigationRail;
