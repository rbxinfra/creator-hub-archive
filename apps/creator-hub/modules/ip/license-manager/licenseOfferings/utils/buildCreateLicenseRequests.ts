import type {
  CreateLicenseRequestLicenseDuration,
  CreateLicenseRequestLicenseTerms,
  LicensesCreateLicenseRequest,
  LicenseType,
} from '@rbx/client-content-licensing-api/v1';
import {
  CreatorEarningsBucket,
  DauBucket,
  LicenseDurationType,
  LicenseVisibility,
  ResellingPermission,
  UniverseContentMaturity,
} from '@rbx/client-content-licensing-api/v1';
import { MonitorType } from '../../ipListings/components/licenseFormTypes';
import { resolveEnableMonetization } from '../../ipListings/utils/shouldRevShareOnActivation';
import { buildLicenseDurationForRequest } from '../../utils/timeLimitedLicense';
import type { LicenseOfferingDraft, OfferingId } from '../licenseOfferingsTypes';
import {
  getIncludedOfferings,
  getLicenseDurationType,
  getLicenseType,
  isTimeLimited,
} from './licenseOfferingDraft';

/** The settings that differ between the offerings a license creates. */
type OfferingRequestSettings = {
  maxAgeRating: UniverseContentMaturity;
  monitorType: MonitorType | null;
  licenseTerms?: CreateLicenseRequestLicenseTerms;
};

/** A time-limited bucket sends the same value as both the min and max day range; everything else is perpetual. */
const buildLicenseDuration = (draft: LicenseOfferingDraft): CreateLicenseRequestLicenseDuration => {
  if (!isTimeLimited(draft.duration)) {
    return buildLicenseDurationForRequest(LicenseDurationType.Perpetual);
  }
  return buildLicenseDurationForRequest(LicenseDurationType.TimeLimited, {
    minDays: draft.duration,
    maxDays: draft.duration,
  });
};

/** Marketplace sales send reselling permission; the other offerings send no license terms. */
const buildLicenseTerms = (draft: LicenseOfferingDraft): CreateLicenseRequestLicenseTerms => ({
  reselling: draft.includedFollowups['allow-reselling']
    ? ResellingPermission.Allowed
    : ResellingPermission.Disallowed,
  minimumCreatorEarningsBucket: CreatorEarningsBucket.NotApplicable,
});

/** The per-offering rules: age rating, monitoring, and license terms. */
const getOfferingRequestSettings = (
  draft: LicenseOfferingDraft,
  id: OfferingId,
): OfferingRequestSettings => {
  switch (id) {
    case 'full-game':
      return {
        maxAgeRating: UniverseContentMaturity.Restricted,
        monitorType: draft.includedFollowups['allow-in-game-sales']
          ? MonitorType.MonitorAndRevshare
          : null,
      };
    case 'marketplace':
      return {
        maxAgeRating: UniverseContentMaturity.None,
        monitorType: null,
        licenseTerms: buildLicenseTerms(draft),
      };
    case 'in-game':
      return { maxAgeRating: UniverseContentMaturity.Restricted, monitorType: null };
    default: {
      const unhandled: never = id;
      throw new Error(`Unhandled offering: ${String(unhandled)}`);
    }
  }
};

const buildLicenseRequest = (
  draft: LicenseOfferingDraft,
  listingId: string,
  id: OfferingId,
): LicensesCreateLicenseRequest => {
  const licenseType: LicenseType = getLicenseType(id);
  const { maxAgeRating, monitorType, licenseTerms } = getOfferingRequestSettings(draft, id);
  return {
    listingId,
    name: draft.name.trim(),
    description: draft.description.trim(),
    royaltyRate: 0,
    dau7DayThreshold: DauBucket.None,
    creatorDau7DayThreshold: DauBucket.None,
    maxAgeRating,
    countries: [],
    visibility: LicenseVisibility.Private,
    enableMonetization: resolveEnableMonetization({
      durationType: getLicenseDurationType(draft),
      licenseType,
      monitorType,
    }),
    licenseDuration: buildLicenseDuration(draft),
    licenseType,
    ...(licenseTerms ? { licenseTerms } : {}),
  };
};

/** Creates one license request per included offering, since the API takes a single license type each. */
export const buildCreateLicenseRequests = (
  draft: LicenseOfferingDraft,
  listingId: string,
): LicensesCreateLicenseRequest[] =>
  getIncludedOfferings(draft).map((id) => buildLicenseRequest(draft, listingId, id));
