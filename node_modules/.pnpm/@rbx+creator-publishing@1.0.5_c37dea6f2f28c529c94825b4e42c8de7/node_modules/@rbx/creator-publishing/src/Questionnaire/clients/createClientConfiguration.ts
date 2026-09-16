import { Configuration } from '@rbx/clients-core';
import type { Middleware } from '@rbx/clients-core';
import {
  getBEDEV1ServiceBasePath,
  getBEDEV2ServiceBasePath,
} from '../../queries/utils/getBasePaths';
import { getQuestionnaireClientLogger } from './questionnaireClientLogging';

// Package-local mirror of creator-hub's `@modules/clients/utils/createClientConfiguration`.
// Differences from the app version, required for this to be a shareable package:
//   - Request-level unified logging is host-injected rather than importing the app-internal
//     `unifiedLoggerClient` (`@modules/eventStream`). When a host calls
//     `configureQuestionnaireClients`, that logger is passed to `Configuration` here and installs
//     the same `apivitals` request instrumentation as the app version. Unconfigured hosts simply
//     omit it (requests still work; questionnaire product telemetry is separate and unaffected).
//   - `registerMrRouterDevConsole` (dev-only console helper from `@rbx/clients-core/mr-router`) is
//     registered by the host at startup, not here. `enableMrRouter` request routing is preserved.

type ServiceType = 'bedev1' | 'bedev2';

type CreateClientConfigurationOptions = {
  middleware?: Middleware[];
  credentials?: RequestCredentials;
  enableMrRouter?: boolean;
  enableBoundAuthToken?: boolean;
  boundAuthTokenLoadTimeout?: number;
  boundAuthTokenDataTimeout?: number;
};

export function createClientConfiguration(
  serviceName: string,
  serviceType: ServiceType,
  options?: CreateClientConfigurationOptions,
): Configuration {
  const basePath =
    serviceType === 'bedev1'
      ? getBEDEV1ServiceBasePath(serviceName)
      : getBEDEV2ServiceBasePath(serviceName);

  const enableMrRouter = options?.enableMrRouter ?? true;
  const unifiedLogger = getQuestionnaireClientLogger();

  return new Configuration({
    robloxSiteDomain: process.env.robloxSiteDomain,
    basePath,
    credentials: options?.credentials ?? 'include',
    enableMrRouter,
    ...(unifiedLogger && { unifiedLogger }),
    ...(options?.middleware && { middleware: options.middleware }),
    ...(options?.enableBoundAuthToken !== undefined && {
      enableBoundAuthToken: options.enableBoundAuthToken,
    }),
    ...(options?.boundAuthTokenLoadTimeout !== undefined && {
      boundAuthTokenLoadTimeout: options.boundAuthTokenLoadTimeout,
    }),
    ...(options?.boundAuthTokenDataTimeout !== undefined && {
      boundAuthTokenDataTimeout: options.boundAuthTokenDataTimeout,
    }),
  });
}
