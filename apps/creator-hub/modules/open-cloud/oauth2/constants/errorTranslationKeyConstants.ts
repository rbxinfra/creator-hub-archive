import {
  ApplicationErrorResponseCode,
  EApplicationErrorResponseFields,
} from '@modules/clients/applicationAuthorization';

export type TCommonApplicationErrorResponseCode =
  | typeof ApplicationErrorResponseCode.ApplicationNameTaken
  | typeof ApplicationErrorResponseCode.InvalidArgument
  | typeof ApplicationErrorResponseCode.MalformedRedirectUri
  | typeof ApplicationErrorResponseCode.TextInappropriate
  | typeof ApplicationErrorResponseCode.TargetUnauthorizedAccess
  | typeof ApplicationErrorResponseCode.ActiveApplicationLimitExceeded
  | typeof ApplicationErrorResponseCode.InvalidImageFile
  | typeof ApplicationErrorResponseCode.PublishLimitExceeded
  | typeof ApplicationErrorResponseCode.ArgumentExceedsLimit
  | typeof ApplicationErrorResponseCode.ReviewSubmissionRequired;

export type TErrorFieldTranslation = { [key in EApplicationErrorResponseFields]?: string } | string;
export type TErrorCodeTranslationMap = {
  [key in TCommonApplicationErrorResponseCode]: TErrorFieldTranslation;
};

const errorCodeTranslationKeys: TErrorCodeTranslationMap = {
  [ApplicationErrorResponseCode.InvalidArgument]: {
    [EApplicationErrorResponseFields.TermsOfServiceUri]: 'Response.InvalidTermsOfServiceUri',
    [EApplicationErrorResponseFields.PrivacyPolicyUri]: 'Response.InvalidPrivacyPolicyUri',
    [EApplicationErrorResponseFields.Summary]: 'Response.InvalidSummary',
    [EApplicationErrorResponseFields.Name]: 'Response.InvalidName',
    [EApplicationErrorResponseFields.VideoUri]: 'Response.InvalidReviewVideoUri',
    [EApplicationErrorResponseFields.RequestedCategory]: 'Response.InvalidReviewCategory',
  },
  [ApplicationErrorResponseCode.TextInappropriate]: {
    [EApplicationErrorResponseFields.Summary]: 'Response.InappropriateSummary',
    [EApplicationErrorResponseFields.Name]: 'Response.InappropriateAppName',
    [EApplicationErrorResponseFields.CategoryJustification]:
      'Response.InappropriateCategoryJustification',
  },
  [ApplicationErrorResponseCode.ArgumentExceedsLimit]: {
    [EApplicationErrorResponseFields.CategoryJustification]: 'Response.ReviewJustificationTooLong',
  },
  [ApplicationErrorResponseCode.ApplicationNameTaken]: 'Response.DuplicateAppName',
  [ApplicationErrorResponseCode.MalformedRedirectUri]: 'Response.MalformedRedirectUri',
  [ApplicationErrorResponseCode.TargetUnauthorizedAccess]: 'Response.OAuthUnauthorizedAccess',
  [ApplicationErrorResponseCode.ActiveApplicationLimitExceeded]: 'Response.OAuthMaxNumberApps',
  [ApplicationErrorResponseCode.InvalidImageFile]: 'Response.InvalidImageFile2',
  [ApplicationErrorResponseCode.PublishLimitExceeded]: 'Response.PublishLimitExceeded',
  [ApplicationErrorResponseCode.ReviewSubmissionRequired]: 'Response.ReviewSubmissionRequired',
};

export default errorCodeTranslationKeys;
