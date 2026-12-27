import { StatusCodes } from '@rbx/core';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';

type ApprovalNoteFailure = { kind: 'blocked' } | { kind: 'unavailable' };

export class ApprovalNoteModerationError extends Error {
  constructor(readonly failure: ApprovalNoteFailure) {
    super('Rejection note moderation failed');
  }
}

export async function getApprovalNoteModerationError(error: unknown) {
  const response = getResponseFromError(error);
  if (
    response?.status !== StatusCodes.BAD_REQUEST &&
    response?.status !== StatusCodes.SERVICE_UNAVAILABLE &&
    response?.status !== StatusCodes.GATEWAY_TIMEOUT
  ) {
    return undefined;
  }

  try {
    const body: unknown = await response.clone().json();
    if (!body || typeof body !== 'object' || !('errorCategory' in body)) {
      return undefined;
    }

    if (
      response.status === StatusCodes.BAD_REQUEST &&
      body.errorCategory === 'approval_note_moderation_blocked'
    ) {
      return new ApprovalNoteModerationError({ kind: 'blocked' });
    }

    if (
      (response.status === StatusCodes.SERVICE_UNAVAILABLE &&
        body.errorCategory === 'approval_note_moderation_unavailable') ||
      (response.status === StatusCodes.GATEWAY_TIMEOUT &&
        body.errorCategory === 'approval_note_moderation_timeout')
    ) {
      return new ApprovalNoteModerationError({ kind: 'unavailable' });
    }
  } catch {
    // An unrecognized response falls through to the existing generic decision error.
  }

  return undefined;
}
