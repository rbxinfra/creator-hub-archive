import { getResponseFromError } from '@modules/clients/utils';
import { extractStringValueFromError } from '@modules/clients/utils/errorHelpers';

const isExperimentCreationErrorDueToDuplicatedName = async (error: unknown) => {
  const response = getResponseFromError(error);
  if (!response || response.status !== 400) {
    return false;
  }

  const responseBody: unknown = await response.json();
  if (
    extractStringValueFromError(responseBody, 'message') !== 'ExperimentWithSameNameAlreadyExist'
  ) {
    return false;
  }
  return true;
};

export default isExperimentCreationErrorDueToDuplicatedName;
