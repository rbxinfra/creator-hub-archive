import {
  LicenseDurationType,
  LicenseModerationStatus,
  LicenseType,
  type LicenseResponse,
} from '@rbx/client-content-licensing-api/v1';

const getEligibleAgreementCandidateLicenses = (
  licenses: readonly LicenseResponse[] | undefined,
  applicableLicenseType: LicenseType = LicenseType.FullExperience,
): LicenseResponse[] =>
  licenses?.filter(
    (license) =>
      (license.licenseType ?? LicenseType.FullExperience) === applicableLicenseType &&
      !license.archived &&
      (!license.moderationStatus ||
        license.moderationStatus === LicenseModerationStatus.Approved) &&
      (!license.licenseDuration?.durationType ||
        license.licenseDuration.durationType !== LicenseDurationType.TimeLimited),
  ) ?? [];

export default getEligibleAgreementCandidateLicenses;
