import type { Payouts } from '@airwallex/components-sdk';

const getNonEmptyString = (value?: string): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  return trimmed;
};

/**
 * Best available label for a submitted beneficiary. The nickname field is
 * optional in the embedded form, so fall back through the identifying
 * fields the form does collect before giving up and letting the caller
 * number the row instead.
 */
export const getBeneficiaryNickname = ({
  beneficiary,
  nickname,
}: Payouts.BeneficiaryFormValue): string | undefined => {
  const fullName = [beneficiary.first_name, beneficiary.last_name]
    .filter((name): name is string => Boolean(name?.trim()))
    .join(' ');

  return (
    getNonEmptyString(nickname) ??
    getNonEmptyString(beneficiary.company_name) ??
    getNonEmptyString(beneficiary.bank_details?.account_name) ??
    getNonEmptyString(fullName)
  );
};
