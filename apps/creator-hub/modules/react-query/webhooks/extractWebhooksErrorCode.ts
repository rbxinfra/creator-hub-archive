import { getResponseFromError } from '@modules/clients/utils';

const extractWebhooksErrorCode = async (error: unknown) => {
  const responseError = getResponseFromError(error);
  if (responseError?.body && typeof responseError.json === 'function') {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- untyped JSON error body, so `code` may be null
    const errorResponse = (await responseError.json()) as { code?: string | number | null } | null;
    return errorResponse?.code?.toString();
  }

  return undefined;
};

export default extractWebhooksErrorCode;
