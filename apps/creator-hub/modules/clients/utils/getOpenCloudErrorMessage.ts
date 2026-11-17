import getResponseFromError from './getResponseFromError';

/**
 * Reads the server's message from an Open Cloud v2 error body (`{ code, message, details }`).
 * Errors thrown by `@rbx/client-open-cloud` only carry a generic "Response from <url> returned an
 * error code" message, so callers that show the reason to the user should use this instead.
 */
export default async function getOpenCloudErrorMessage(
  error: unknown,
): Promise<string | undefined> {
  const response = getResponseFromError(error);
  if (!response) {
    return undefined;
  }

  try {
    const body: unknown = await response.clone().json();
    if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
      return body.message || undefined;
    }
  } catch {
    // Not a JSON body.
  }
  return undefined;
}
