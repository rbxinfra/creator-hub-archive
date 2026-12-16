import { createFetchClient } from '@rbx/clients-core';
import { getBEDEV2ServiceBasePath } from './utils';

const landingPageApiUrl =
  process.env.FORMS_PROXY_URL ?? getBEDEV2ServiceBasePath('landing-page-api');

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function createLandingPageApiClient<Paths extends object>({
  locale,
  baseUrl = landingPageApiUrl,
  fetchImpl,
}: {
  locale: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}) {
  const { hostname } = new URL(baseUrl);
  const loopback = hostname === 'localhost' || hostname === '127.0.0.1';
  const client = createFetchClient<Paths>({
    baseUrl: baseUrl.replace(/\/+$/, ''),
    credentials: loopback ? 'omit' : 'include',
    enableMrRouter: !loopback,
    robloxSiteDomain: process.env.robloxSiteDomain,
    ...(fetchImpl === undefined ? {} : { fetch: fetchImpl }),
  });
  const headers = {
    Accept: 'application/json',
    'Accept-Language': locale,
    ...(loopback && process.env.robloxSiteDomain
      ? { 'X-Roblox-Domain': process.env.robloxSiteDomain }
      : {}),
  };
  return { client, headers };
}
