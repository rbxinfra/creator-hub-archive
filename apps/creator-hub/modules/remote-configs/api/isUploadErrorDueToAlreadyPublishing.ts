import { getResponseFromError } from '@modules/clients/utils';
import { extractStringValueFromError } from '@modules/clients/utils/errorHelpers';

const isUploadErrorDueToAlreadyPublishing = async (error: unknown): Promise<boolean> => {
  const response = getResponseFromError(error);
  if (!response || response.status !== 400) {
    return false;
  }
  const responseBody: unknown = await response.json();
  if (extractStringValueFromError(responseBody, 'message') !== 'MultipleDraftNotSupported') {
    return false;
  }
  return true;
};
export default isUploadErrorDueToAlreadyPublishing;
