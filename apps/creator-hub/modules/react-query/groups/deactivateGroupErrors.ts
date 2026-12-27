import { StatusCodes } from '@rbx/core';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import GroupErrorCodes from '@modules/group/interface/GroupErrorCodes';
import { getEnumKeyByValue } from '@modules/miscellaneous/utils';

// The deactivate endpoint gives codes 18 and 19 meanings that differ from GroupErrorCodes;
// 41 is excluded defensively against future GroupErrorCodes additions (which currently end at 38).
const DEACTIVATE_GROUP_INVALID_GROUP_CODE = 1;
const DEACTIVATE_GROUP_UNAVAILABLE_CODE = 18;
const DEACTIVATE_GROUP_INSUFFICIENT_PERMISSIONS_CODE = 19;
const DEACTIVATE_GROUP_NOT_ELIGIBLE_CODE = 41;
const DEACTIVATE_GROUP_GENERIC_CODE = 0;

// Named after the groups API error codes, not the server's groups_api_deactivate_group_total cause
// label, so dashboards that join the two need a mapping.
export type DeactivateGroupFailureReason =
  | 'InvalidGroupId'
  | 'OperationUnavailable'
  | 'InsufficientPermissions'
  | 'GroupNotEligibleForDeactivation'
  | 'Generic'
  | 'ChallengeAbandoned'
  | 'ChallengeInvalidated'
  | 'ChallengeLoadFailed'
  | 'ChallengeUnknown'
  | 'Unknown';

const reasonByErrorCode: Partial<Record<number, DeactivateGroupFailureReason>> = {
  [DEACTIVATE_GROUP_INVALID_GROUP_CODE]: 'InvalidGroupId',
  [DEACTIVATE_GROUP_UNAVAILABLE_CODE]: 'OperationUnavailable',
  [DEACTIVATE_GROUP_INSUFFICIENT_PERMISSIONS_CODE]: 'InsufficientPermissions',
  [DEACTIVATE_GROUP_NOT_ELIGIBLE_CODE]: 'GroupNotEligibleForDeactivation',
  [DEACTIVATE_GROUP_GENERIC_CODE]: 'Generic',
};

const reasonByChallengeKind: Partial<Record<string, DeactivateGroupFailureReason>> = {
  abandoned: 'ChallengeAbandoned',
  invalidated: 'ChallengeInvalidated',
  loadfailed: 'ChallengeLoadFailed',
  unknown: 'ChallengeUnknown',
};

// @rbx/clients-core does not export ChallengeError, so match the shape its challenge middleware rejects with.
const getChallengeKind = (error: unknown): string | undefined => {
  if (!(error instanceof Error) || !('parameters' in error)) {
    return undefined;
  }
  const { parameters } = error;
  if (typeof parameters !== 'object' || parameters === null || !('kind' in parameters)) {
    return undefined;
  }
  return typeof parameters.kind === 'string' ? parameters.kind : undefined;
};

export class DeactivateGroupError extends Error {
  readonly reason: DeactivateGroupFailureReason;

  readonly errorCode?: number;

  readonly httpStatus?: number;

  constructor(
    messageKey: string,
    details: { reason: DeactivateGroupFailureReason; errorCode?: number; httpStatus?: number },
    options: ErrorOptions,
  ) {
    super(messageKey, options);
    this.reason = details.reason;
    this.errorCode = details.errorCode;
    this.httpStatus = details.httpStatus;
  }
}

export const toDeactivateGroupError = async (error: unknown): Promise<DeactivateGroupError> => {
  const challengeKind = getChallengeKind(error);
  if (challengeKind !== undefined) {
    return new DeactivateGroupError(
      'Error.UnknownError',
      { reason: reasonByChallengeKind[challengeKind] ?? 'ChallengeUnknown' },
      { cause: error },
    );
  }

  let errorMsgKey = 'Error.UnknownError';
  const parsedError = await tryParseResponseError(error);
  if (parsedError?.code === DEACTIVATE_GROUP_UNAVAILABLE_CODE) {
    errorMsgKey = 'Message.DeactivateGroupUnavailable';
  } else if (
    parsedError &&
    parsedError.code !== DEACTIVATE_GROUP_INSUFFICIENT_PERMISSIONS_CODE &&
    parsedError.code !== DEACTIVATE_GROUP_NOT_ELIGIBLE_CODE
  ) {
    const nameOfError = getEnumKeyByValue(GroupErrorCodes, parsedError.code);
    if (nameOfError) {
      errorMsgKey = `Error.${nameOfError}`;
    }
  }
  return new DeactivateGroupError(
    errorMsgKey,
    {
      reason: (parsedError && reasonByErrorCode[parsedError.code]) ?? 'Unknown',
      errorCode: parsedError?.code,
      httpStatus: parsedError?.status,
    },
    { cause: error },
  );
};

export const toDeactivationEligibilityError = async (
  error: unknown,
): Promise<DeactivateGroupError> => {
  const parsedError = await tryParseResponseError(error);
  const isUnavailable =
    parsedError?.status === StatusCodes.CONFLICT &&
    parsedError.code === DEACTIVATE_GROUP_UNAVAILABLE_CODE;
  return new DeactivateGroupError(
    isUnavailable ? 'Message.DeactivateGroupUnavailable' : 'Error.UnknownError',
    {
      reason: isUnavailable ? 'OperationUnavailable' : 'Unknown',
      errorCode: parsedError?.code,
      httpStatus: parsedError?.status,
    },
    { cause: error },
  );
};

// Failures that can arrive after the deactivate committed, e.g. a gateway timeout or a retry's 404.
export const mayHideCommit = ({ reason, errorCode, httpStatus }: DeactivateGroupError) =>
  (errorCode === undefined && !reason.startsWith('Challenge')) ||
  errorCode === DEACTIVATE_GROUP_INVALID_GROUP_CODE ||
  (httpStatus !== undefined && httpStatus >= 500);
