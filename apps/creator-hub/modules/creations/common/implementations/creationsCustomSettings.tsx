import React, { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useAuthentication } from '@modules/authentication/providers';
import commerceApiClient from '@modules/clients/commerce';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import priceConfigurationApi from '@modules/clients/priceConfigurationApi';
import serviceEfficiencyClient from '@modules/clients/serviceEfficiency';
import { createCustomSettingsWithArgs } from '@modules/settings/implementations/createCustomSettings';
import type CreationsCustomSettings from '../interfaces/CreationsCustomSettings';
import type { CreationsCustomSettingsArgs } from './CreationsCustomSettingsManager';
import CreationsCustomSettingsManager from './CreationsCustomSettingsManager';

/**
 * Please update all implementations of `useUniverseIdDerivedFromRouter` in sync
 * (We often cannot import from `creations/common` due to test-breaking circular dependencies)
 */
function useUniverseIdDerivedFromRouter(): number | undefined {
  const router = useRouter();

  const universeId = useMemo(() => {
    const { id } = router.query;

    if (typeof id !== 'string') {
      return undefined;
    }
    return parseInt(id, 10);
  }, [router.query]);
  return universeId;
}

// Layouts mount this provider above `Authenticated`, and every settings request needs a session.
// Withhold the universe id until authentication confirms a session so the manager skips the fetch.
// Moderated users have a session but no user record; they keep loading the settings, as before.
const StatusesWithoutSession = new Set<ReturnType<typeof useAuthentication>['status']>([
  'initial',
  'loading',
  'unauthenticated',
  'logged-out',
  'error',
]);

function useCreationsCustomSettingsArgs(): CreationsCustomSettingsArgs {
  const universeId = useUniverseIdDerivedFromRouter();
  const { status } = useAuthentication();
  return [StatusesWithoutSession.has(status) ? undefined : universeId];
}

const creationsCustomSettingsManager = new CreationsCustomSettingsManager(
  serviceEfficiencyClient,
  priceConfigurationApi,
  itemconfigurationClient,
  commerceApiClient,
);

const { CustomSettingsProvider, useCustomSettings, CustomSettingsContext } =
  createCustomSettingsWithArgs<CreationsCustomSettings, CreationsCustomSettingsArgs>(
    creationsCustomSettingsManager,
    useCreationsCustomSettingsArgs,
  );

const CreationsCustomSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  return <CustomSettingsProvider>{children}</CustomSettingsProvider>;
};

export type CreationsCustomSettingsInjectionType = ReturnType<typeof useCustomSettings>;

export {
  CreationsCustomSettingsProvider,
  useCustomSettings as useCreationsCustomSettings,
  CustomSettingsContext as CreationsCustomSettingsContextForTestingOnly,
};
