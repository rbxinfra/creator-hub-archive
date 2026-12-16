import { createLandingPageApiClient, isRecord } from '../landingPageApi';

// Public templates-only endpoint in landing-page-api (no generated client package exists yet).
type TemplatesPath = '/v1/templates';
type TemplatesQuery = {
  readonly displayLocations: string;
  readonly locale?: string;
};

export type LandingPageTemplateEntry = {
  readonly robloxComponent?: string;
  readonly template?: unknown;
};

export type DisplayLocationTemplateMapping = {
  readonly displayLocation?: string;
  readonly robloxComponentToTemplateId?: Readonly<Record<string, string>>;
};

export type LandingPageTemplatesResponse = {
  readonly templates?: Readonly<Record<string, LandingPageTemplateEntry>>;
  readonly componentMappings?: readonly DisplayLocationTemplateMapping[];
  readonly localizedLiterals?: Readonly<Record<string, string>>;
};

type TemplatesPaths = {
  [Path in TemplatesPath]: {
    get: {
      parameters: { query: TemplatesQuery };
      responses: { 200: { content: { 'application/json': LandingPageTemplatesResponse } } };
    };
  };
};

export type FetchLandingPageTemplatesParams = {
  readonly displayLocation: string;
  readonly locale: string;
  readonly signal?: AbortSignal;
  readonly baseUrl?: string;
};

export const fetchAnalyticsSduiTemplates = async ({
  displayLocation,
  locale,
  signal,
  baseUrl,
}: FetchLandingPageTemplatesParams): Promise<LandingPageTemplatesResponse> => {
  const { client, headers } = createLandingPageApiClient<TemplatesPaths>({ baseUrl, locale });

  const normalizedLocale = locale.replace('-', '_').toLowerCase();
  const { data, response } = await client.GET('/v1/templates', {
    params: {
      query: {
        displayLocations: displayLocation,
        locale: normalizedLocale,
      },
    },
    headers,
    signal,
  });

  if (!response.ok) {
    throw Object.assign(new Error('Analytics templates request failed'), {
      status: response.status,
    });
  }
  if (!isRecord(data)) {
    throw new Error('Invalid templates response from landing-page-api');
  }
  return data;
};
