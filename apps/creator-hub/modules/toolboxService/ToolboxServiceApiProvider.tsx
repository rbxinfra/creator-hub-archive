import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { FrontendFlagsGetValuesRequest } from '@rbx/client-toolbox-service/v1';
import toolboxClient from '@modules/clients/toolboxService';
import type { FrontendFlags } from './toolboxFeatureManagement';
import {
  buildFrontendFlags,
  DEFAULT_FRONTEND_FLAGS,
  FRONTEND_FLAG_NAMES,
} from './toolboxFeatureManagement';

export type TToolboxServiceApiProviderProps = {
  children?: React.ReactNode;
};

export type ToolboxServiceApiProviderContext = {
  frontendFlags: FrontendFlags;
  getFrontendFlags: (frontendFlagsGetValuesRequest: FrontendFlagsGetValuesRequest) => Promise<void>;
  loadingFrontendFlags: boolean;
};
export const ToolboxServiceApiProviderContext =
  createContext<ToolboxServiceApiProviderContext | null>(null);

const ToolboxServiceApiProvider = ({
  children,
}: TToolboxServiceApiProviderProps): React.JSX.Element => {
  const [frontendFlags, setFrontendFlags] = useState<FrontendFlags>(DEFAULT_FRONTEND_FLAGS);
  const [loadingFrontendFlags, setLoadingFrontendFlags] = useState<boolean>(false);

  const getFrontendFlags = useCallback(
    async (request: FrontendFlagsGetValuesRequest): Promise<void> => {
      try {
        const flagValues = await toolboxClient.getFrontendFlagsValues(request);

        // Each flag takes the response value, or false if the response doesn't include it
        const newFrontendFlags = buildFrontendFlags(
          (flagName) => flagValues?.data?.[flagName] ?? false,
        );

        setFrontendFlags(newFrontendFlags);
      } catch {
        // currently we swallow these errors. the network requests are still logged in the console if they fail.
      }
    },
    [],
  );

  // Get frontend flags when the provider loads.
  useEffect(() => {
    let isMounted = true;
    const frontendFlagsGetValuesRequest: FrontendFlagsGetValuesRequest = {
      flags: [...FRONTEND_FLAG_NAMES],
    };
    // oxlint-disable-next-line react/set-state-in-effect -- fetches the flags on mount and sets the loading flag as the request starts; moving this provider to react-query would remove the effect
    setLoadingFrontendFlags(true);
    void (async () => {
      await getFrontendFlags(frontendFlagsGetValuesRequest);
      if (isMounted) {
        setLoadingFrontendFlags(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [getFrontendFlags]);

  const value = useMemo(() => {
    return {
      frontendFlags,
      getFrontendFlags,
      loadingFrontendFlags,
    };
  }, [frontendFlags, getFrontendFlags, loadingFrontendFlags]);

  return (
    <ToolboxServiceApiProviderContext.Provider value={value}>
      {children}
    </ToolboxServiceApiProviderContext.Provider>
  );
};

export default ToolboxServiceApiProvider;

export function useToolboxServiceApiProvider(): ToolboxServiceApiProviderContext {
  const context = useContext(ToolboxServiceApiProviderContext);
  if (context === null) {
    throw new Error('useToolboxServiceApiProvider must be used within a ToolboxServiceApiProvider');
  }
  return context;
}
