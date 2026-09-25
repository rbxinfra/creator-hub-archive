import type { UnifiedLogger } from '@rbx/unified-logger';
import { getCreatorPublishingClientLogger } from './creatorPublishingClientLogging';

type FetchClientConfiguration = {
  baseUrl: string;
  credentials: RequestCredentials;
  enableMrRouter?: boolean;
  unifiedLogger?: UnifiedLogger;
};

/** Defers client creation until first use so hosts can inject their logger during app startup. */
const createLazyFetchClient = <Client>(
  createFetchClient: (configuration: FetchClientConfiguration) => Client,
  configuration: Omit<FetchClientConfiguration, 'unifiedLogger'>,
): (() => Client) => {
  let client: Client | undefined;

  return () => {
    const unifiedLogger = getCreatorPublishingClientLogger();
    client ??= createFetchClient({
      ...configuration,
      ...(unifiedLogger && { unifiedLogger }),
    });
    return client;
  };
};

export default createLazyFetchClient;
