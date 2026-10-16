import type { FC, PropsWithChildren } from 'react';
import { createContext, useContext, useMemo } from 'react';
import { makeAnalyticsQueryGatewayClient } from '@modules/clients/analytics/analyticsQueryGateway';
import { RAQIV2WithPollingDefaults } from '@modules/clients/analytics/analyticsRAQIShared';
import { CreatorAnalyticsAntiCheatImpactClient } from './antiCheatImpact.creatorAnalytics';
import type { AntiCheatImpactClient } from './antiCheatImpact.types';
import { ANTI_CHEAT_IMPACT_METRIC_BINDINGS } from './antiCheatImpactBindings';

const createDefaultClient = (): AntiCheatImpactClient =>
  new CreatorAnalyticsAntiCheatImpactClient(
    makeAnalyticsQueryGatewayClient(RAQIV2WithPollingDefaults),
    ANTI_CHEAT_IMPACT_METRIC_BINDINGS,
  );

const AntiCheatImpactClientContext = createContext<AntiCheatImpactClient | null>(null);

type AntiCheatImpactProviderProps = PropsWithChildren<{
  /** Overrides the default client (tests and Storybook inject a fake here). */
  client?: AntiCheatImpactClient;
}>;

export const AntiCheatImpactProvider: FC<AntiCheatImpactProviderProps> = ({ children, client }) => {
  const resolvedClient = useMemo(() => client ?? createDefaultClient(), [client]);

  return (
    <AntiCheatImpactClientContext.Provider value={resolvedClient}>
      {children}
    </AntiCheatImpactClientContext.Provider>
  );
};

export const useAntiCheatImpactClient = (): AntiCheatImpactClient => {
  const client = useContext(AntiCheatImpactClientContext);
  if (client === null) {
    throw new Error('useAntiCheatImpactClient must be used within an AntiCheatImpactProvider');
  }
  return client;
};
