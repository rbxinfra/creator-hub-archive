import type { FC } from 'react';
import { useRouter } from 'next/router';
import {
  getMrRouterEnvName,
  setMrRouterEnvName,
  subscribeMrRouterEnvName,
} from '@rbx/clients-core/mr-router';
import { DevToolbar } from '@rbx/dev-toolbar';
import codeowners from '@generated/dev-toolbar/codeowners.json';
import { generatedFlags } from '@generated/flags/allFlags';
import { useFlagContexts } from '@modules/feature-flag-local-overrides/useFlagContexts';
import type { DevToolbarPageConfig } from './types';

const version = document.querySelector<HTMLMetaElement>('meta[name="version"]')?.content;

// barista-telemetry-api for the environment the build targets. Kept in this lazily loaded module,
// not `@rbx/env-utils`' URL map, so its internal hosts stay out of the bundle every visitor loads.
// sitetest2 and Luobu have no deployment, so the toolbar shows their telemetry as absent.
const TELEMETRY_APIS: Partial<Record<typeof process.env.targetEnvironment, string>> = {
  production: 'https://apis.simulprod.com/barista-telemetry-api',
  sitetest1: 'https://snc2-apis.sitetest1.simulpong.com/barista-telemetry-api',
  sitetest3: 'https://apis.sitetest3.simulpong.com/barista-telemetry-api',
};
const isGlobalBuild = process.env.buildTarget === 'global';
const telemetryApi = isGlobalBuild ? TELEMETRY_APIS[process.env.targetEnvironment] : undefined;
const environment = isGlobalBuild
  ? process.env.targetEnvironment
  : `Luobu ${process.env.targetEnvironment}`;
const mrRouter =
  process.env.targetEnvironment !== 'production'
    ? {
        getEnvName: getMrRouterEnvName,
        setEnvName: setMrRouterEnvName,
        subscribe: subscribeMrRouterEnvName,
      }
    : undefined;

// The toolbar shows P2 for pages without a priority.
const CreatorHubDevToolbar: FC<DevToolbarPageConfig> = ({ priority, rosId }) => {
  const { pathname } = useRouter();
  const flagContexts = useFlagContexts();
  return (
    <DevToolbar
      route={pathname}
      priority={priority}
      version={version}
      codeowners={{ ownership: codeowners, pagesDir: 'apps/creator-hub/pages' }}
      rosId={rosId}
      vitals={{ baseUrl: telemetryApi, environment }}
      flags={{ items: generatedFlags, contexts: flagContexts }}
      mrRouter={mrRouter}
    />
  );
};

export default CreatorHubDevToolbar;
