import type { TaxDocumentationStatusVariant } from './taxDocumentationStatus';

export type TaxDocumentationBannerVariant =
  | 'actionRequired'
  | 'curingRequired'
  | 'underReview'
  | 'treatyEligible'
  | 'failed';

/** Tax Service owns onboarding state; this mapping only chooses explanatory copy. */
export function resolveTaxDocumentationBannerVariant(
  status: TaxDocumentationStatusVariant,
): TaxDocumentationBannerVariant | undefined {
  switch (status) {
    case 'notStarted':
      return 'actionRequired';
    case 'curingRequired':
      return 'curingRequired';
    case 'underReview':
      return 'underReview';
    case 'failed':
      return 'failed';
    case 'additionalInfoNeeded':
    case 'approved':
    default:
      return undefined;
  }
}
