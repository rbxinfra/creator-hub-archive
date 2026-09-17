const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * The pinned SDK declares `submit()` as `{ values, errors? }` and does not
 * include an id in `BeneficiaryFormSubmitResponse`. Some environments extend
 * the documented beneficiary payload with its canonical `beneficiary_id`.
 * Accept only that exact path; guessing generic `id` fields could persist or
 * withdraw to an unrelated identifier.
 */
export const extractSubmittedBeneficiaryId = (response: unknown): string | undefined => {
  if (!isRecord(response)) {
    return undefined;
  }

  const values = response.values;
  if (!isRecord(values)) {
    return undefined;
  }

  const beneficiary = values.beneficiary;
  if (!isRecord(beneficiary)) {
    return undefined;
  }

  const beneficiaryId = beneficiary.beneficiary_id;
  return typeof beneficiaryId === 'string' && beneficiaryId.trim() !== ''
    ? beneficiaryId
    : undefined;
};
