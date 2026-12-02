import type { FC } from 'react';
import { useRouter } from 'next/router';
import { DevToolbar } from '@rbx/dev-toolbar';
import type { PagePriority } from '@rbx/unified-logger/react';
import codeowners from '@generated/dev-toolbar/codeowners.json';
import { generatedFlags } from '@generated/flags/allFlags';
import { useFlagContexts } from '@modules/feature-flag-local-overrides/useFlagContexts';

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

// `priority` is the page's `loggerConfig.priority`; the toolbar shows P2 without one.
const CreatorHubDevToolbar: FC<{ priority?: PagePriority }> = ({ priority }) => {
  const { pathname } = useRouter();
  const flagContexts = useFlagContexts();
  return (
    <DevToolbar
      route={pathname}
      priority={priority}
      version={version}
      codeowners={{ ownership: codeowners, pagesDir: 'apps/creator-hub/pages' }}
      vitals={{ baseUrl: telemetryApi, environment }}
      flags={{ items: generatedFlags, contexts: flagContexts }}
    />
  );
};

export default CreatorHubDevToolbar;
