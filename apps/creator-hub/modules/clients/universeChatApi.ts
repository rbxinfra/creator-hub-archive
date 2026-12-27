import { getBEDEV2ServiceBasePath } from './utils';

const BASE_PATH = getBEDEV2ServiceBasePath('universe-chat-api');
const CSRF_TOKEN_HEADER = 'x-csrf-token';

export type GlobalChatStatus = 'Enabled' | 'Disabled';

export type GetUniverseChatUniverseSettingsResponse = {
  universeId: number;
  globalChatStatus: GlobalChatStatus;
  isEligibleToSeeGlobalChatSetting?: boolean;
};

export type UpdateUniverseChatUniverseSettingsRequest = {
  globalChatStatus?: GlobalChatStatus;
};

async function fetchWithCredentials(
  path: string,
  csrfToken: string | null | undefined,
  options: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> } = {},
): Promise<Response> {
  const url = `${BASE_PATH}${path}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (csrfToken) {
    headers[CSRF_TOKEN_HEADER] = csrfToken;
  }
  return fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });
}

export async function getUniverseChatUniverseSettings(
  universeId: string,
): Promise<GetUniverseChatUniverseSettingsResponse> {
  const response = await fetchWithCredentials(
    `/v1/universe-chat-universe-settings/${universeId}`,
    undefined,
    { method: 'GET' },
  );
  if (!response.ok) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- untyped JSON error body
    const errBody = (await response.json().catch(() => ({}))) as { message?: string } | null;
    throw Object.assign(new Error(errBody?.message ?? response.statusText), {
      response,
      status: response.status,
    });
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- untyped JSON body
  return (await response.json()) as GetUniverseChatUniverseSettingsResponse;
}

export async function updateUniverseChatUniverseSettings(
  universeId: string,
  body: UpdateUniverseChatUniverseSettingsRequest,
): Promise<void> {
  const path = `/v1/universe-chat-universe-settings/${universeId}`;
  const init = {
    method: 'POST',
    body: JSON.stringify(body),
  };

  let response = await fetchWithCredentials(path, undefined, init);
  if (response.status === 403) {
    const token = response.headers.get(CSRF_TOKEN_HEADER);
    if (token) {
      response = await fetchWithCredentials(path, token, init);
    }
  }

  if (!response.ok) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- untyped JSON error body
    const errBody = (await response.json().catch(() => ({}))) as { message?: string } | null;
    throw Object.assign(new Error(errBody?.message ?? response.statusText), {
      response,
      status: response.status,
    });
  }
}
