import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import type {
  MakeRAQIV2RequestOptions,
  RAQIV2CombinedAPIClientWrapper,
} from '../utils/makeRAQIV2Request';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';
import { maybeThrowRAQIV2InternalException } from '../utils/RAQIV2InternalException';
import { validateRAQIV2Request } from '../utils/validateRAQIV2Request';

export const makeValidatedRAQIV2Request = (
  request: RAQIV2UIQueryRequest,
  client: RAQIV2CombinedAPIClientWrapper,
  options: MakeRAQIV2RequestOptions,
): Promise<RAQIV2QueryResponses> => {
  const validationError = validateRAQIV2Request(request);
  if (validationError.length > 0) {
    throw validationError[0];
  }
  maybeThrowRAQIV2InternalException(request.resource, 'useRAQIV2Request');
  return makeRAQIV2Request(request, client, options);
};
