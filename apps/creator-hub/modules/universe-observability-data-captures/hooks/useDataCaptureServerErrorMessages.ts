import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MAX_MEMORY_USAGE_PERCENTAGE,
  MIN_MEMORY_USAGE_PERCENTAGE,
} from '../constants/dataCaptureFormConstants';
import type { DataCaptureServerErrorField } from '../utils/parseDataCaptureSaveError';

const QUERY_FIELDS = new Set<DataCaptureServerErrorField>([
  'clientSceneQueries',
  'serverSceneQueries',
]);

const WHOLE_NUMBER_FIELDS = new Set<DataCaptureServerErrorField>([
  'placeVersion',
  'memoryCapacityMegabytes',
  'clientFrameRate',
  'serverFrameRate',
]);

/**
 * Messages for config-service validation errors.
 * The steps keep their own copies of the messages they also show while typing.
 */
const useDataCaptureServerErrorMessages = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const invalidValue = tPendingTranslation(
    'Enter a valid value.',
    'Validation message when a data capture value is rejected by the server and no more specific message applies.',
    translationKey('Error.DataCapture.InvalidValue', TranslationNamespace.AnalyticsObservability),
  );
  const queryRequired = tPendingTranslation(
    'Select at least one query.',
    'Validation message when a data capture is saved without a scene analysis query.',
    translationKey('Error.DataCapture.QueryRequired', TranslationNamespace.AnalyticsObservability),
  );
  const keyRestriction = tPendingTranslation(
    'Use letters, numbers, or the symbols . - _ . Up to 250 characters.',
    'Helper text describing the allowed characters and length for a data capture key.',
    translationKey('Description.DataCapture.KeyRestriction', TranslationNamespace.Analytics),
  );
  const captureCount = tPendingTranslation(
    'Enter a whole number from 1 to 50.',
    'Validation message when the number of captures is outside 1 to 50.',
    translationKey('Error.DataCapture.NumberOfCaptures', TranslationNamespace.Analytics),
  );
  const wholeNumber = tPendingTranslation(
    'Enter a whole number of 0 or more.',
    'Validation message when a data capture place version is not a whole number of 0 or more.',
    translationKey('Error.DataCapture.PlaceVersion', TranslationNamespace.Analytics),
  );
  const memoryUsage = tPendingTranslation(
    'Enter a number from {min} to {max}.',
    'Validation message when a number is outside its allowed range. {min} and {max} are the smallest and largest allowed values, already formatted.',
    translationKey('Error.NumberOutOfRange', TranslationNamespace.Analytics),
    { min: String(MIN_MEMORY_USAGE_PERCENTAGE), max: String(MAX_MEMORY_USAGE_PERCENTAGE) },
  );
  const saveFailed = tPendingTranslation(
    'Could not save the data capture. Please try again later.',
    'Error shown when saving a data capture request fails.',
    translationKey('Error.DataCapture.SaveFailed', TranslationNamespace.AnalyticsObservability),
  );

  const messageFor = useCallback(
    (field: DataCaptureServerErrorField, code: string): string => {
      if (field === 'key') {
        return keyRestriction;
      }
      if (field === 'numberOfCaptures') {
        return captureCount;
      }
      if (QUERY_FIELDS.has(field)) {
        return code === 'MissingRequiredField' ? queryRequired : invalidValue;
      }
      if (WHOLE_NUMBER_FIELDS.has(field)) {
        return wholeNumber;
      }
      if (field === 'memoryUsagePercentage') {
        return memoryUsage;
      }
      return invalidValue;
    },
    [captureCount, invalidValue, keyRestriction, memoryUsage, queryRequired, wholeNumber],
  );

  return { messageFor, saveFailed };
};

export default useDataCaptureServerErrorMessages;
