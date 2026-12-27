import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export const defaultErrorCode = 999;

// SubmitDevexErrorCode.InsufficientFunds. From this form, almost always the earned Robux limit.
const insufficientFundsErrorCode = 40;

const errorMapping: { [key: number]: string } = {
  // SubmitDevexErrorCode.UserCannotCashout — includes DevEx suspension rejections from billing-api.
  30: 'Message.DevExSuspendedSubmitError',
  50: 'Message.IncorrectCredentials',
};

const genericError = 'Message.GenericError';

export const getErrorMessage = (
  translate: (key: string, args?: { [key: string]: string }) => string,
  tPendingTranslation: TPendingTranslationFunction,
  errorCode: number,
) => {
  if (errorCode === insufficientFundsErrorCode) {
    return tPendingTranslation(
      'You do not have enough earned Robux to complete this transaction.',
      'Error shown when a creator tries to cash out more Robux than they have earned',
      translationKey('Message.InsufficientEarnedRobux', TranslationNamespace.DevEx),
      undefined,
      { fallbackToEnglishWhenMissing: true },
    );
  }

  if (errorMapping[errorCode]) {
    return translate(errorMapping[errorCode]);
  }

  return translate(genericError);
};
