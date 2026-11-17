import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import type { TProductKey } from '../types';
import NavigationConfigsContext from './NavigationConfigsContext';
import useNavigationConfigs from './useNavigationConfigs';
import useNavigationSendEvent from './useNavigationSendEvent';

export type NavigationConfigsOverrideProps = {
  currentProduct: TProductKey;
  drawerVariant?: 'fullScreen' | 'belowAppBar';
  /**
   * Destination for the top-nav nebula analytics assistant chat entrypoint (experience-scoped).
   * When set, the nebula links here instead of the docs assistant.
   */
  analyticsAssistantChatHref?: string;
  /** Universe id backing the analytics assistant chat entrypoint, used for click telemetry. */
  analyticsAssistantChatUniverseId?: number;
  children?: React.ReactNode;
};

/**
 * Narrows the surrounding `NavigationConfigsProvider` to the product and drawer of one route tree.
 * Layouts render this instead of nesting a second provider: a nested provider repeated the
 * navigation IXP fetches, built a second event logger, and reset the rail state on every page load.
 */
const NavigationConfigsOverride: FunctionComponent<NavigationConfigsOverrideProps> = ({
  currentProduct,
  drawerVariant,
  analyticsAssistantChatHref,
  analyticsAssistantChatUniverseId,
  children,
}) => {
  const configs = useNavigationConfigs();
  const sendEvent = useNavigationSendEvent(currentProduct, configs.target, configs.environment);

  const value = useMemo(
    () => ({
      ...configs,
      currentProduct,
      drawerVariant: drawerVariant ?? configs.drawerVariant,
      analyticsAssistantChatHref,
      analyticsAssistantChatUniverseId,
      sendEvent,
    }),
    [
      analyticsAssistantChatHref,
      analyticsAssistantChatUniverseId,
      configs,
      currentProduct,
      drawerVariant,
      sendEvent,
    ],
  );

  return (
    <NavigationConfigsContext.Provider value={value}>{children}</NavigationConfigsContext.Provider>
  );
};

export default NavigationConfigsOverride;
