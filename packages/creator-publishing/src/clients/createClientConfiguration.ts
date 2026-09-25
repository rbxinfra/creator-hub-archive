import { Configuration } from '@rbx/clients-core';
import type { Middleware } from '@rbx/clients-core';
import { getBEDEV1ServiceBasePath, getBEDEV2ServiceBasePath } from '../queries/utils/getBasePaths';
import { getCreatorPublishingClientLogger } from './creatorPublishingClientLogging';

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
  const unifiedLogger = getCreatorPublishingClientLogger();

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
