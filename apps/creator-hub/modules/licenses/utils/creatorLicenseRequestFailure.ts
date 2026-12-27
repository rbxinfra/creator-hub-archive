import getResponseFromError from '@modules/clients/utils/getResponseFromError';

const MAX_LOGGED_ERROR_MESSAGE_LENGTH = 500;
const MAX_LOGGED_ERROR_STACK_LENGTH = 2000;

export const CreatorLicenseRequestFailureStep = {
  LoadLicense: 'loadLicense',
  SelectApplyAs: 'selectApplyAs',
  SelectExperience: 'selectExperience',
  SelectCreationReadiness: 'selectCreationReadiness',
  SetLicenseRequirements: 'setLicenseRequirements',
  SubmitApplication: 'submitApplication',
} as const;

export type CreatorLicenseRequestFailureStep =
  (typeof CreatorLicenseRequestFailureStep)[keyof typeof CreatorLicenseRequestFailureStep];

export const CreatorLicenseRequestFailureOperation = {
  LoadPublicLicense: 'loadPublicLicense',
  LoadGroupRoles: 'loadGroupRoles',
  LoadGroupOwnership: 'loadGroupOwnership',
  CheckMarketplaceEarnings: 'checkMarketplaceEarnings',
  CheckMarketplaceEarningsPartial: 'checkMarketplaceEarningsPartial',
  LoadEligibleExperiences: 'loadEligibleExperiences',
  LoadUniverseDetails: 'loadUniverseDetails',
  LookupGamePass: 'lookupGamePass',
  LookupDeveloperProduct: 'lookupDeveloperProduct',
  CheckSalesAvenueRegistration: 'checkSalesAvenueRegistration',
  ModeratePitch: 'moderatePitch',
  UploadPitchImage: 'uploadPitchImage',
  LoadLicenseListing: 'loadLicenseListing',
  LoadExperienceSummary: 'loadExperienceSummary',
  LoadExperienceGuidelines: 'loadExperienceGuidelines',
  SubmitApplication: 'submitApplication',
} as const;

export type CreatorLicenseRequestFailureOperation =
  (typeof CreatorLicenseRequestFailureOperation)[keyof typeof CreatorLicenseRequestFailureOperation];

export type CreatorLicenseRequestFailureContext = {
  step: CreatorLicenseRequestFailureStep;
  operation: CreatorLicenseRequestFailureOperation;
  licenseId?: string | null;
  creatorId?: number;
  creatorType?: string;
  experienceId?: number;
};

export type CreatorLicenseRequestFailureParams = Record<string, string | number>;

/** Tags which dependency failed so the experience picker can name it in the failure event. */
export class LicenseRequestDependencyError extends Error {
  readonly operation: CreatorLicenseRequestFailureOperation;

  constructor(operation: CreatorLicenseRequestFailureOperation, cause: unknown) {
    super(getErrorMessage(cause), { cause });
    this.name = 'LicenseRequestDependencyError';
    this.operation = operation;
  }
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  return value.slice(0, maxLength);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }
  if (typeof error === 'string' && error.length > 0) {
    return error;
  }
  return 'Request failed';
}

function getErrorStack(error: unknown): string | undefined {
  if (error instanceof Error && error.stack != null && error.stack.length > 0) {
    return error.stack;
  }
  return undefined;
}

function getLoggedErrorSource(error: unknown): unknown {
  if (error instanceof LicenseRequestDependencyError && error.cause != null) {
    return error.cause;
  }
  return error;
}

export function buildCreatorLicenseRequestFailureParams(
  error: unknown,
  context: CreatorLicenseRequestFailureContext,
): CreatorLicenseRequestFailureParams {
  const source = getLoggedErrorSource(error);
  const operation =
    error instanceof LicenseRequestDependencyError ? error.operation : context.operation;
  const httpStatus = getResponseFromError(source)?.status;
  const errorStack = getErrorStack(source);

  return {
    step: context.step,
    operation,
    ...(context.licenseId != null && context.licenseId.length > 0
      ? { licenseId: context.licenseId }
      : {}),
    ...(context.creatorId != null ? { creatorId: context.creatorId } : {}),
    ...(context.creatorType != null && context.creatorType.length > 0
      ? { creatorType: context.creatorType }
      : {}),
    ...(context.experienceId != null ? { experienceId: context.experienceId } : {}),
    ...(httpStatus != null ? { httpStatus } : {}),
    errorMessage: truncate(getErrorMessage(source), MAX_LOGGED_ERROR_MESSAGE_LENGTH),
    ...(errorStack != null
      ? { errorStack: truncate(errorStack, MAX_LOGGED_ERROR_STACK_LENGTH) }
      : {}),
  };
}
