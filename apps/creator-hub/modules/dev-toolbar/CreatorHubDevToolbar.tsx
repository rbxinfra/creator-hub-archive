import type { FC } from 'react';
import { useRouter } from 'next/router';
import { DevToolbar } from '@rbx/dev-toolbar';
import codeowners from '@generated/dev-toolbar/codeowners.json';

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

const CreatorHubDevToolbar: FC = () => {
  const { pathname } = useRouter();
  return (
    <DevToolbar
      route={pathname}
      version={version}
      codeowners={{ ownership: codeowners, pagesDir: 'apps/creator-hub/pages' }}
      vitals={{ baseUrl: telemetryApi, environment }}
    />
  );
};

export default CreatorHubDevToolbar;
