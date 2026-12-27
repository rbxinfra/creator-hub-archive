import { LicenseDurationType, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { MonitorType } from '../components/licenseFormTypes';
import type { MonitorType as MonitorTypeValue } from '../components/licenseFormTypes';

export interface RevShareOnActivationParams {
  durationType?: LicenseDurationType;
  licenseType?: LicenseType;
}

/** Collaboration, marketplace sale, and time-limited licenses require rev share on activation. */
export function shouldRevShareOnActivation({
  durationType,
  licenseType,
}: RevShareOnActivationParams): boolean {
  return (
    durationType === LicenseDurationType.TimeLimited ||
    licenseType === LicenseType.CollaborationInExperienceSale ||
    licenseType === LicenseType.MarketplaceSale
  );
}

/** Resolves `enableMonetization` for IP holder license create and edit requests. */
export function resolveEnableMonetization({
  durationType,
  licenseType,
  monitorType,
}: RevShareOnActivationParams & { monitorType: MonitorTypeValue | null }): boolean {
  if (shouldRevShareOnActivation({ durationType, licenseType })) {
    return true;
  }
  return monitorType === MonitorType.MonitorAndRevshare;
}
