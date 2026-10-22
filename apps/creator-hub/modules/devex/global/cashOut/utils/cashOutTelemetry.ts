import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';

const validationFields = [
  ['firstName', 'first_name'],
  ['lastName', 'last_name'],
  ['email', 'email'],
  ['password', 'password'],
  ['robuxAmount', 'robux_amount'],
  ['agreeTOS', 'agree_tos'],
  ['agreeInfo', 'agree_info'],
] as const;

export type CashOutValidationErrors = Partial<
  Record<(typeof validationFields)[number][0], { type: string }>
>;

export function getCashOutValidationParameters(errors: CashOutValidationErrors) {
  const parameters: Record<string, string> = {};
  for (const [field, category] of validationFields) {
    const error = errors[field];
    if (error) {
      const rule = ['required', 'pattern', 'min', 'max'].includes(error.type)
        ? error.type
        : 'other';
      parameters[`validation_${category}`] = rule;
    }
  }
  return parameters;
}

export async function getCashOutFailureReason(error: unknown) {
  const response = getResponseFromError(error);
  if (!response) {
    return 'no_response';
  }
  if (response.status === 429) {
    return 'rate_limited';
  }
  if (response.status >= 500 && response.status < 600) {
    return 'server_error';
  }
  if (response.status >= 400 && response.status < 500) {
    try {
      // Preserve the original response for the form's existing error message.
      const parsed = await tryParseResponseError(response.clone());
      switch (parsed?.code) {
        case 30:
          return 'cannot_cash_out';
        case 40:
          return 'insufficient_funds';
        case 50:
          return 'incorrect_credentials';
        case undefined:
        default:
          break;
      }
    } catch {
      // Unreadable responses still have a useful HTTP status category.
    }
    return response.status === 401 || response.status === 403
      ? 'authentication_or_permission'
      : 'request_rejected';
  }
  return 'unknown';
}
