import type { LicensesCreateLicenseRequest } from '@rbx/client-content-licensing-api/v1';
import {
  DauBucket,
  LicenseDurationType,
  LicenseType,
  LicenseVisibility,
  UniverseContentMaturity,
} from '@rbx/client-content-licensing-api/v1';
import { resolveEnableMonetization } from '../../ipListings/utils/shouldRevShareOnActivation';
import { buildLicenseDurationForRequest } from '../../utils/timeLimitedLicense';
import type { LicenseOfferingDraft } from '../licenseOfferingsTypes';

/** Creates one full game license request, which is perpetual and private for the listing. */
export const buildCreateLicenseRequests = (
  draft: LicenseOfferingDraft,
  listingId: string,
): LicensesCreateLicenseRequest[] => [
  {
    listingId,
    name: draft.name.trim(),
    description: draft.description.trim(),
    royaltyRate: 0,
    dau7DayThreshold: DauBucket.None,
    creatorDau7DayThreshold: DauBucket.None,
    maxAgeRating: UniverseContentMaturity.Restricted,
    countries: [],
    visibility: LicenseVisibility.Private,
    licenseType: LicenseType.FullExperience,
    licenseDuration: buildLicenseDurationForRequest(LicenseDurationType.Perpetual),
    enableMonetization: resolveEnableMonetization({
      durationType: LicenseDurationType.Perpetual,
      licenseType: LicenseType.FullExperience,
      monitorType: null,
    }),
  },
];
